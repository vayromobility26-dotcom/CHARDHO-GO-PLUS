
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const S = {
  get(k, d) {
    try {
      const v = localStorage.getItem("cg_" + k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("cg_" + k, JSON.stringify(v));
    } catch {}
  }
};

let client = null;
let currentDriver = null;
let currentVehicleType = null;
let tab = "act";

function toast(message) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = message;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function money(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function getSupabaseClient() {
  const config =
    window.CHARDHO_SUPABASE_CONFIG ||
    window.CHARDO_SUPABASE_CONFIG;

  if (!window.supabase?.createClient) {
    throw new Error("Supabase library load avvaledhu.");
  }

  if (!config) {
    throw new Error("Supabase config dorakaledhu. HTML script links check cheyyi.");
  }

  const url = config.url || config.supabaseUrl;
  const key =
    config.publishableKey ||
    config.anonKey ||
    config.supabaseKey ||
    config.supabaseAnonKey;

  if (!url || !key) {
    throw new Error("Supabase URL / publishable key config lo levu.");
  }

  return window.supabase.createClient(url, key);
}

function showMessage(message) {
  const view = $("#v");
  if (view) {
    view.innerHTML = `
      <div class="card">
        <p>${escapeHTML(message)}</p>
      </div>`;
  }
}

function paintNotes() {
  const notes = S.get("notes", [
    "Welcome to CHARDHO GO+ Driver!",
    "Complete KYC to start receiving rides."
  ]);

  const list = $("#nlist");
  const count = $("#ncount");

  if (list) {
    list.innerHTML = notes
      .map(note => `<li>${escapeHTML(note)}</li>`)
      .join("");
  }

  if (count) count.textContent = notes.length;
}

function setupShell() {
  paintNotes();

  $("#bell")?.addEventListener("click", () => {
    $("#npanel")?.classList.toggle("show");
  });

  $("#sosBtn")?.addEventListener("click", () => {
    $("#sosModal")?.classList.add("show");
  });

  $("#sosClose")?.addEventListener("click", () => {
    $("#sosModal")?.classList.remove("show");
  });

  $("#sosSend")?.addEventListener("click", () => {
    $("#sosModal")?.classList.remove("show");

    const notes = S.get("notes", []);
    notes.unshift("SOS alert sent to support.");
    S.set("notes", notes.slice(0, 20));

    paintNotes();
    toast("SOS alert sent.");
  });

  const onlineSwitch = $("#online");

  if (onlineSwitch) {
    const paintOnline = () => {
      const online = S.get("online", false);
      onlineSwitch.classList.toggle("on", online);

      const label = $("#onlbl");
      if (label) label.textContent = online ? "Online" : "Offline";
    };

    paintOnline();

    onlineSwitch.addEventListener("click", () => {
      S.set("online", !S.get("online", false));
      paintOnline();
    });
  }
}

function formatDate(value) {
  if (!value) return "";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function rideCard(ride, type) {
  const status = escapeHTML(ride.booking_status || "pending");

  return `
    <div class="card" style="
      margin-bottom:15px;
      border-left:5px solid ${type === "active" ? "#d62839" : "#ffb30f"};
    ">
      <div class="row">
        <h3>Ride ${escapeHTML(ride.id.slice(0, 8))}</h3>
        <span class="badge">${status.toUpperCase()}</span>
      </div>

      <div class="route" style="color:var(--muted);line-height:1.9">
        📍 ${escapeHTML(ride.pickup_location)}
        <br>
        🏁 ${escapeHTML(ride.drop_location)}
      </div>

      <div style="margin-top:12px">
        <b>Vehicle:</b> ${escapeHTML(ride.vehicle_type || "-")}
        <br>
        <b>Fare:</b> ${money(ride.estimated_fare)}
        <br>
        <b>Distance:</b> ${escapeHTML(ride.distance_km ?? "-")} km
        <br>
        <b>Requested:</b> ${escapeHTML(formatDate(ride.created_at))}
      </div>
    </div>
  `;
}

async function loadRides() {
  const view = $("#v");
  if (!view) return;

  view.innerHTML = `<div class="card">Loading rides...</div>`;

  try {
    const { data: sessionData, error: sessionError } =
      await client.auth.getSession();

    if (sessionError) throw sessionError;

    const session = sessionData?.session;

    if (!session) {
      showMessage("Driver login session dorakaledhu. Dashboard nunchi login ayi Rides open cheyyi.");
      return;
    }

    const { data: userData, error: userError } =
      await client.auth.getUser();

    if (userError) throw userError;

    currentDriver = userData.user;

    if (!currentDriver) {
      showMessage("Driver account dorakaledhu. Malli login avvandi.");
      return;
    }

    const { data: profile, error: profileError } = await client
      .from("driver_profiles")
      .select("id, full_name, vehicle_type, approval_status")
      .eq("id", currentDriver.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      showMessage("Driver profile dorakaledhu.");
      return;
    }

    if (profile.approval_status !== "approved") {
      showMessage("Mee driver account inka approved avvaledhu.");
      return;
    }

    currentVehicleType = profile.vehicle_type;

    const [activeResult, requestResult, historyResult] =
      await Promise.all([
        client
          .from("bookings")
          .select("*")
          .eq("driver_id", currentDriver.id)
          .in("booking_status", ["accepted", "ongoing"])
          .order("created_at", { ascending: false }),

        client
          .from("bookings")
          .select("*")
          .eq("booking_status", "pending")
          .is("driver_id", null)
          .ilike("vehicle_type", currentVehicleType)
          .order("created_at", { ascending: false }),

        client
          .from("bookings")
          .select("*")
          .eq("driver_id", currentDriver.id)
          .eq("booking_status", "completed")
          .order("created_at", { ascending: false })
      ]);

    if (activeResult.error) throw activeResult.error;
    if (requestResult.error) throw requestResult.error;
    if (historyResult.error) throw historyResult.error;

    window.driverActiveRides = activeResult.data || [];
    window.driverRideRequests = requestResult.data || [];
    window.driverRideHistory = historyResult.data || [];

    paint();
  } catch (error) {
    console.error("Rides page error:", error);
    showMessage("Rides load avvaledhu: " + (error.message || "Unknown error"));
  }
}

function act() {
  const active = window.driverActiveRides || [];
  const requests = window.driverRideRequests || [];

  let html = "";

  if (active.length) {
    html += `<h3 style="margin-bottom:12px">Your Active Ride</h3>`;

    html += active
      .map(ride => rideCard(ride, "active"))
      .join("");
  }

  html += `<h3 style="margin:20px 0 12px">Ride Requests</h3>`;

  if (requests.length) {
    html += requests
      .map(ride => rideCard(ride, "request"))
      .join("");
  } else {
    html += `
      <div class="card">
        <p>No new ride requests available right now.</p>
      </div>`;
  }

  if (!active.length && !requests.length) {
    html = `
      <div class="card">
        <p>No active rides or ride requests available.</p>
      </div>`;
  }

  return html;
}

function his() {
  const history = window.driverRideHistory || [];

  if (!history.length) {
    return `<div class="card"><p>No completed rides yet.</p></div>`;
  }

  return history.map(ride => rideCard(ride, "history")).join("");
}

function rev() {
  return `
    <div class="card">
      <p>Ratings and reviews will be available here.</p>
    </div>`;
}

function paint() {
  const view = $("#v");
  if (!view) return;

  const renderers = { act, his, rev };
  view.innerHTML = renderers[tab]();

  $$(".tabs button").forEach(button => {
    button.classList.toggle("on", button.dataset.t === tab);
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  setupShell();

  $$(".tabs button").forEach(button => {
    button.addEventListener("click", () => {
      tab = button.dataset.t;
      paint();
    });
  });

  try {
    client = getSupabaseClient();
    await loadRides();
  } catch (error) {
    console.error(error);
    showMessage(error.message || "Supabase connection error.");
  }
});
