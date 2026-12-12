/* =========================================================
   CHARDHO GO+ ADMIN PANEL
   LIVE SUPABASE DATA
   Riders   : customer_profiles
   Drivers  : driver_profiles
   KYC      : driver_kyc_documents
   Rides    : bookings
========================================================= */

(function () {
  "use strict";

  const $ = (selector, root = document) =>
    root.querySelector(selector);

  const state = {
    client: null,
    adminEmail: "",
    riders: [],
    drivers: [],
    documents: [],
    rides: [],
    currentPage: "dashboard",
    search: "",
    rideFilter: "all"
  };

  const REQUIRED_DOCS = [
    "aadhaar",
    "driving_license",
    "vehicle_rc",
    "vehicle_insurance"
  ];

  const pages = [
    ["dashboard", "▦", "Dashboard"],
    ["customers", "☺", "Riders"],
    ["drivers", "⚑", "Drivers"],
    ["rides", "🚘", "Rides"],
    ["payments", "₹", "Payments"],
    ["analytics", "▥", "Analytics"],
    ["settings", "⚙", "Settings"]
  ];

  /* =========================
     BASIC HELPERS
  ========================= */

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function money(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN");
  }

  function dateText(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function shortId(value) {
    return value ? String(value).slice(0, 8) : "—";
  }

  function titleCase(value) {
    return String(value || "unknown")
      .replace(/_/g, " ")
      .replace(/\b\w/g, char => char.toUpperCase());
  }

  function notify(message, type = "success") {
    const toast = $("#toast");

    if (!toast) {
      alert(message);
      return;
    }

    toast.textContent = message;
    toast.className = "toast " + type;
    toast.style.display = "block";

    setTimeout(() => {
      toast.style.display = "none";
    }, 3000);
  }

  function showError(error) {
    console.error("CHARDHO GO+ Admin:", error);

    const message = error?.message || String(error);

    notify(message, "error");
  }

  function view() {
    return $("#view");
  }

  function mount(html) {
    const target = view();

    if (target) target.innerHTML = html;
  }

  function empty(message) {
    return `
      <div class="empty-state">
        ${esc(message)}
      </div>
    `;
  }

  function pill(value) {
    const status = String(value || "unknown").toLowerCase();

    return `
      <span class="status-pill ${esc(status)}">
        ${esc(titleCase(status))}
      </span>
    `;
  }

  function pageHeader(title, description, actions = "") {
    return `
      <div class="page-heading">
        <div>
          <h2>${esc(title)}</h2>
          <p>${esc(description)}</p>
        </div>
        <div class="toolbar">
          ${actions}
        </div>
      </div>
    `;
  }

  function stat(label, value, icon) {
    return `
      <div class="stat-card">
        <div class="stat-icon">${icon}</div>
        <div class="stat-label">${esc(label)}</div>
        <div class="stat-value">${esc(value)}</div>
      </div>
    `;
  }

  function refreshButton() {
    return `
      <button class="btn btn-secondary"
        data-action="refresh-current">
        ↻ Refresh
      </button>
    `;
  }

  function searchBox(placeholder = "Search...") {
    return `
      <input
        class="in"
        id="adminSearch"
        type="search"
        placeholder="${esc(placeholder)}"
        value="${esc(state.search)}"
      >
    `;
  }

  /* =========================
     SUPABASE CLIENT
  ========================= */

  function getClient() {
    if (window.supabaseClient) {
      state.client = window.supabaseClient;
      return state.client;
    }

    if (!window.supabase || !window.CHARDHO_SUPABASE_CONFIG) {
      throw new Error("Supabase configuration not found.");
    }

    const config = window.CHARDHO_SUPABASE_CONFIG;

    state.client = window.supabase.createClient(
      config.url,
      config.publishableKey
    );

    window.supabaseClient = state.client;

    return state.client;
  }

  /* =========================
     ADMIN VERIFICATION
  ========================= */

  async function verifyAdmin() {
    const client = getClient();

    const {
      data: { user },
      error: authError
    } = await client.auth.getUser();

    if (authError) throw authError;

    if (!user) {
      window.location.replace("login.html");
      return false;
    }

    const { data, error } = await client
      .from("admin_users")
      .select("user_id,role,is_active")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (
      !data ||
      data.role !== "admin" ||
      data.is_active !== true
    ) {
      await client.auth.signOut();
      window.location.replace("login.html");
      return false;
    }

    state.adminEmail = user.email || "";

    const email = $("#adminEmail");
    const who = $("#who");

    if (email) email.textContent = state.adminEmail;
    if (who) who.textContent = state.adminEmail;

    return true;
  }

  /* =========================
     LOAD RIDERS
  ========================= */

  async function loadRiders() {
    const client = getClient();

    let result = await client
      .from("customer_profiles")
      .select("id,fullname,mobile_number,created_at")
      .order("created_at", { ascending: false });

    if (
      result.error &&
      result.error.message.toLowerCase().includes("fullname")
    ) {
      result = await client
        .from("customer_profiles")
        .select("id,full_name,mobile_number,created_at")
        .order("created_at", { ascending: false });
    }

    if (result.error) throw result.error;

    state.riders = result.data || [];

    return state.riders;
  }

  /* =========================
     LOAD DRIVERS
  ========================= */

  async function loadDrivers() {
    const client = getClient();

    const { data, error } = await client
      .from("driver_profiles")
      .select(`
        id,
        full_name,
        email,
        mobile_number,
        city,
        vehicle_type,
        vehicle_registration,
        vehicle_model,
        approval_status,
        is_online
      `)
      .order("full_name", { ascending: true });

    if (error) throw error;

    state.drivers = data || [];

    const docs = await client
      .from("driver_kyc_documents")
      .select("driver_id,document_type,file_path,status");

    if (docs.error) {
      console.warn(
        "KYC documents could not load:",
        docs.error.message
      );
      state.documents = [];
    } else {
      state.documents = docs.data || [];
    }

    return state.drivers;
  }

  /* =========================
     LOAD RIDES
  ========================= */

  async function loadRides() {
    const client = getClient();

    const { data, error } = await client
      .from("bookings")
      .select(`
        id,
        customer_id,
        driver_id,
        pickup_location,
        drop_location,
        vehicle_type,
        booking_status,
        created_at
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    state.rides = data || [];

    return state.rides;
  }

  /* =========================
     NAVIGATION
  ========================= */

  function renderNavigation() {
    const nav = $("#nav");
    if (!nav) return;

    nav.innerHTML = pages.map(([id, icon, label]) => `
      <a href="#${id}"
         data-page="${id}"
         class="${state.currentPage === id ? "active" : ""}">
        <span>${icon}</span>
        <span>${label}</span>
      </a>
    `).join("");
  }

  function setPageTitle() {
    const page = pages.find(item => item[0] === state.currentPage);
    const title = $("#title");

    if (title && page) title.textContent = page[2];
  }

  function navigate(page) {
    const valid = pages.some(item => item[0] === page);

    state.currentPage = valid ? page : "dashboard";
    state.search = "";

    location.hash = state.currentPage;

    renderNavigation();
    setPageTitle();
    renderCurrentPage();
  }

  /* =========================
     DASHBOARD
  ========================= */

  async function renderDashboard() {
    mount(`
      ${pageHeader(
        "Dashboard",
        "CHARDHO GO+ live platform overview",
        refreshButton()
      )}
      <div class="loading-state">Loading live data...</div>
    `);

    const results = await Promise.allSettled([
      loadRiders(),
      loadDrivers(),
      loadRides()
    ]);

    const errors = results
      .filter(item => item.status === "rejected")
      .map(item => item.reason?.message || "Unknown error");

    mount(`
      ${pageHeader(
        "Dashboard",
        "CHARDHO GO+ live platform overview",
        refreshButton()
      )}

      <div class="stats-grid">
        ${stat("Total Riders", state.riders.length, "☺")}
        ${stat("Total Drivers", state.drivers.length, "🚘")}
        ${stat("Total Rides", state.rides.length, "🛣")}
        ${stat(
          "Pending Rides",
          state.rides.filter(r =>
            String(r.booking_status).toLowerCase() === "pending"
          ).length,
          "⌛"
        )}
      </div>

      ${errors.length ? `
        <div class="notice">
          Some data could not load:
          ${errors.map(esc).join("<br>")}
        </div>
      ` : ""}

      <section class="panel">
        <div class="section-heading">
          <h3>Recent Rides</h3>
          <button class="btn btn-secondary"
            data-action="go-rides">View All</button>
        </div>

        ${renderRideTable(state.rides.slice(0, 5))}
      </section>
    `);
  }
    /* =========================
     RIDERS
  ========================= */

  async function renderRiders() {
    mount(`
      ${pageHeader("Riders", "Manage registered customers", refreshButton())}
      <div class="loading-state">Loading riders...</div>
    `);

    await loadRiders();

    const query = state.search.toLowerCase();

    const filtered = state.riders.filter(rider => {
      const name = rider.fullname || rider.full_name || "";
      const mobile = rider.mobile_number || "";

      return (
        name.toLowerCase().includes(query) ||
        mobile.toLowerCase().includes(query) ||
        String(rider.id).toLowerCase().includes(query)
      );
    });

    mount(`
      ${pageHeader(
        "Riders",
        `${state.riders.length} registered riders`,
        refreshButton()
      )}

      <div class="panel">
        <div class="toolbar">${searchBox("Search name, mobile or ID")}</div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rider</th>
                <th>Mobile</th>
                <th>Rider ID</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map(rider => `
                <tr>
                  <td>${esc(rider.fullname || rider.full_name || "—")}</td>
                  <td>${esc(rider.mobile_number || "—")}</td>
                  <td>${esc(shortId(rider.id))}</td>
                  <td>${esc(dateText(rider.created_at))}</td>
                </tr>
              `).join("") : `
                <tr><td colspan="4">${empty("No riders found.")}</td></tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  /* =========================
     DRIVERS
  ========================= */

  async function renderDrivers() {
    mount(`
      ${pageHeader("Drivers", "Manage drivers and KYC verification", refreshButton())}
      <div class="loading-state">Loading drivers...</div>
    `);

    await loadDrivers();

    const query = state.search.toLowerCase();

    const filtered = state.drivers.filter(driver => {
      return [
        driver.full_name,
        driver.email,
        driver.mobile_number,
        driver.city,
        driver.vehicle_registration
      ].some(value =>
        String(value || "").toLowerCase().includes(query)
      );
    });

    mount(`
      ${pageHeader(
        "Drivers",
        `${state.drivers.length} registered drivers`,
        refreshButton()
      )}

      <div class="panel">
        <div class="toolbar">${searchBox("Search driver, mobile, city or vehicle")}</div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Driver</th>
                <th>Mobile</th>
                <th>City</th>
                <th>Vehicle</th>
                <th>Online</th>
                <th>Approval</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map(driver => `
                <tr>
                  <td>${esc(driver.full_name || "—")}</td>
                  <td>${esc(driver.mobile_number || "—")}</td>
                  <td>${esc(driver.city || "—")}</td>
                  <td>
                    ${esc(titleCase(driver.vehicle_type))}
                    <br>
                    <small>${esc(driver.vehicle_registration || "—")}</small>
                  </td>
                  <td>${pill(driver.is_online ? "online" : "offline")}</td>
                  <td>${pill(driver.approval_status)}</td>
                  <td>
                    <button class="btn btn-small btn-primary"
                      data-action="view-driver"
                      data-id="${esc(driver.id)}">
                      View
                    </button>
                  </td>
                </tr>
              `).join("") : `
                <tr><td colspan="7">${empty("No drivers found.")}</td></tr>
              `}
            </tbody>
          </table>
        </div>
      </div>
    `);
  }

  /* =========================
     RIDE TABLE
  ========================= */

  function renderRideTable(rides) {
    if (!rides.length) return empty("No rides available.");

    return `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Ride ID</th>
              <th>Pickup</th>
              <th>Destination</th>
              <th>Vehicle</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${rides.map(ride => `
              <tr>
                <td>${esc(shortId(ride.id))}</td>
                <td>${esc(ride.pickup_location || "—")}</td>
                <td>${esc(ride.drop_location || "—")}</td>
                <td>${esc(titleCase(ride.vehicle_type))}</td>
                <td>${pill(ride.booking_status)}</td>
                <td>${esc(dateText(ride.created_at))}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  /* =========================
     RIDES
  ========================= */

  async function renderRides() {
    mount(`
      ${pageHeader("Rides", "View all customer bookings", refreshButton())}
      <div class="loading-state">Loading rides...</div>
    `);

    await loadRides();

    const query = state.search.toLowerCase();

    const filtered = state.rides.filter(ride => {
      const matchesSearch = [
        ride.id,
        ride.customer_id,
        ride.driver_id,
        ride.pickup_location,
        ride.drop_location,
        ride.vehicle_type
      ].some(value =>
        String(value || "").toLowerCase().includes(query)
      );

      const matchesStatus =
        state.rideFilter === "all" ||
        String(ride.booking_status).toLowerCase() === state.rideFilter;

      return matchesSearch && matchesStatus;
    });

    mount(`
      ${pageHeader(
        "Rides",
        `${state.rides.length} total bookings`,
        refreshButton()
      )}

      <div class="panel">
        <div class="toolbar">
          ${searchBox("Search ride, pickup or destination")}

          <select class="in" id="rideFilter">
            ${["all", "pending", "accepted", "ongoing", "completed", "cancelled", "rejected"]
              .map(status => `
                <option value="${status}"
                  ${state.rideFilter === status ? "selected" : ""}>
                  ${titleCase(status)}
                </option>
              `).join("")}
          </select>
        </div>

        ${renderRideTable(filtered)}
      </div>
    `);
  }

  /* =========================
     PAYMENTS
  ========================= */

  function renderPayments() {
    mount(`
      ${pageHeader(
        "Payments",
        "Payment records",
        refreshButton()
      )}

      <div class="panel">
        <h3>Payment integration pending</h3>
        <p>
          Live payment records are not connected yet.
          No demo payment amounts are displayed.
        </p>
      </div>
    `);
  }

  /* =========================
     ANALYTICS
  ========================= */

  async function renderAnalytics() {
    mount(`
      ${pageHeader("Analytics", "Live platform statistics", refreshButton())}
      <div class="loading-state">Loading analytics...</div>
    `);

    const results = await Promise.allSettled([
      loadRiders(),
      loadDrivers(),
      loadRides()
    ]);

    const failed = results.some(item => item.status === "rejected");

    mount(`
      ${pageHeader("Analytics", "Live platform statistics", refreshButton())}

      ${failed ? `
        <div class="notice">Some statistics could not be loaded.</div>
      ` : ""}

      <div class="stats-grid">
        ${stat("Registered Riders", state.riders.length, "☺")}
        ${stat("Registered Drivers", state.drivers.length, "🚘")}
        ${stat("Total Bookings", state.rides.length, "🛣")}
        ${stat(
          "Completed Rides",
          state.rides.filter(r =>
            String(r.booking_status).toLowerCase() === "completed"
          ).length,
          "✓"
        )}
      </div>
    `);
  }

  /* =========================
     SETTINGS
  ========================= */

  function renderSettings() {
    mount(`
      ${pageHeader("Settings", "Admin account information")}

      <div class="panel">
        <h3>Admin Account</h3>

        <p><strong>Email:</strong>
          ${esc(state.adminEmail)}
        </p>

        <p><strong>Access:</strong> Administrator</p>

        <p><strong>Database:</strong> Supabase Live</p>

        <button class="btn btn-danger"
          data-action="logout">
          Logout
        </button>
      </div>
    `);
  }

  /* =========================
     ROUTER
  ========================= */

  async function renderCurrentPage() {
    try {
      switch (state.currentPage) {
        case "customers":
          await renderRiders();
          break;

        case "drivers":
          await renderDrivers();
          break;

        case "rides":
          await renderRides();
          break;

        case "payments":
          renderPayments();
          break;

        case "analytics":
          await renderAnalytics();
          break;

        case "settings":
          renderSettings();
          break;

        default:
          await renderDashboard();
      }
    } catch (error) {
      showError(error);

      mount(`
        <div class="error-state">
          <h3>Unable to load data</h3>
          <p>${esc(error.message || "Please try again.")}</p>
          <button class="btn btn-primary"
            data-action="refresh-current">
            Retry
          </button>
        </div>
      `);
    }
  }

  /* =========================
     DIALOG
  ========================= */

  function openDialog(html) {
    const dialog = $("#dlg");

    if (!dialog) return;

    dialog.innerHTML = `
      <div class="dialog-card">
        ${html}
        <div class="dialog-actions">
          <button class="btn btn-secondary"
            data-action="close-dialog">
            Close
          </button>
        </div>
      </div>
    `;

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.classList.add("open");
    }
  }

  function closeDialog() {
    const dialog = $("#dlg");
    if (!dialog) return;

    if (typeof dialog.close === "function" && dialog.open) {
      dialog.close();
    } else {
      dialog.classList.remove("open");
    }
  }
    /* =========================
     VIEW DRIVER + KYC
  ========================= */

  async function viewDriver(id) {
    const driver = state.drivers.find(d => d.id === id);

    if (!driver) {
      notify("Driver not found.");
      return;
    }

    const docs = state.documents.filter(d => d.driver_id === id);

    const requiredMissing = REQUIRED_DOCS.some(type =>
      !docs.some(doc => doc.document_type === type)
    );

    const docsHtml = docs.length
      ? docs.map(doc => `
          <div class="kyc-item">
            <div>
              <strong>${esc(titleCase(doc.document_type))}</strong>
              ${pill(doc.status)}
            </div>
            <div class="kyc-actions">
              <button class="btn btn-secondary"
                data-action="open-document"
                data-id="${esc(id)}"
                data-type="${esc(doc.document_type)}">
                View Document
              </button>

              <button class="btn btn-success"
                data-action="approve-doc"
                data-id="${esc(id)}"
                data-type="${esc(doc.document_type)}">
                Approve
              </button>

              <button class="btn btn-danger"
                data-action="reject-doc"
                data-id="${esc(id)}"
                data-type="${esc(doc.document_type)}">
                Reject
              </button>
            </div>
          </div>
        `).join("")
      : empty("No KYC documents uploaded.");

    openDialog(`
      <div class="dialog-header">
        <h2>Driver Details</h2>
        <button class="btn btn-secondary" data-action="close-dialog">Close</button>
      </div>

      <div class="driver-detail-grid">
        <p><strong>Name:</strong> ${esc(driver.full_name)}</p>
        <p><strong>Email:</strong> ${esc(driver.email)}</p>
        <p><strong>Mobile:</strong> ${esc(driver.mobile_number || "-")}</p>
        <p><strong>City:</strong> ${esc(driver.city || "-")}</p>
        <p><strong>Vehicle:</strong> ${esc(driver.vehicle_type || "-")}</p>
        <p><strong>Registration:</strong> ${esc(driver.vehicle_registration || "-")}</p>
        <p><strong>Approval:</strong> ${pill(driver.approval_status)}</p>
      </div>

      <hr>

      <h3>KYC Documents</h3>

      ${docsHtml}

      ${requiredMissing ? `
        <div class="kyc-recovery">
          <p>Some required KYC documents are missing.</p>
          <button class="btn btn-primary"
            data-action="recover-kyc"
            data-id="${esc(id)}">
            Recover Previous KYC Documents
          </button>
        </div>
      ` : ""}

      <hr>

      <div class="dialog-actions">
        <button class="btn btn-success"
          data-action="approve-driver"
          data-id="${esc(id)}">
          Approve Driver
        </button>

        <button class="btn btn-danger"
          data-action="reject-driver"
          data-id="${esc(id)}">
          Reject Driver
        </button>
      </div>
    `);
  }


  /* =========================
     RECOVER OLD KYC FILES
  ========================= */

  async function recoverDriverKyc(driverId) {
    const oldDriverId = "eb6f73ba-cf49-4af0-b981-e752b34bf844";

    const documents = [
      { type: "aadhaar", extension: "webp" },
      { type: "driving_license", extension: "png" },
      { type: "vehicle_rc", extension: "webp" },
      { type: "vehicle_insurance", extension: "webp" },
      { type: "profile_photo", extension: "webp" }
    ];

    const client = getClient();
    let completed = 0;

    for (const doc of documents) {
      const alreadyExists = state.documents.some(item =>
        item.driver_id === driverId &&
        item.document_type === doc.type
      );

      if (alreadyExists) continue;

      const oldPath =
        `${oldDriverId}/${doc.type}/document.${doc.extension}`;

      const newPath =
        `${driverId}/${doc.type}/document.${doc.extension}`;

      const { data: file, error: downloadError } =
        await client.storage
          .from("driver-kyc")
          .download(oldPath);

      if (downloadError) {
        throw new Error(
          `${doc.type} download failed: ${downloadError.message}`
        );
      }

      const { error: uploadError } =
        await client.storage
          .from("driver-kyc")
          .upload(newPath, file, {
            upsert: true,
            cacheControl: "3600",
            contentType: file.type || "application/octet-stream"
          });

      if (uploadError) {
        throw new Error(
          `${doc.type} upload failed: ${uploadError.message}`
        );
      }

      const { error: recordError } =
        await client
          .from("driver_kyc_documents")
          .upsert({
            driver_id: driverId,
            document_type: doc.type,
            file_path: newPath,
            status: "uploaded"
          }, {
            onConflict: "driver_id,document_type"
          });

      if (recordError) {
        throw new Error(
          `${doc.type} database record failed: ${recordError.message}`
        );
      }

      completed++;
    }

    if (completed === 0) {
      notify("No missing KYC documents found.");
    } else {
      notify(`${completed} KYC documents recovered successfully.`);
    }

    await loadDrivers();
    await viewDriver(driverId);
  }


  /* =========================
     OPEN KYC DOCUMENT
  ========================= */

  async function openDocument(driverId, documentType) {
    const doc = state.documents.find(item =>
      item.driver_id === driverId &&
      item.document_type === documentType
    );

    if (!doc || !doc.file_path) {
      notify("Document path not found.");
      return;
    }

    const client = getClient();

    const { data, error } = await client.storage
      .from("driver-kyc")
      .createSignedUrl(doc.file_path, 300);

    if (error) {
      throw error;
    }

    if (!data || !data.signedUrl) {
      throw new Error("Could not create document link.");
    }

    window.open(data.signedUrl, "_blank", "noopener");
  }


  /* =========================
     UPDATE DOCUMENT STATUS
  ========================= */

  async function updateDocument(driverId, documentType, status) {
    const client = getClient();

    const { error } = await client
      .from("driver_kyc_documents")
      .update({ status })
      .eq("driver_id", driverId)
      .eq("document_type", documentType);

    if (error) throw error;

    notify(`Document ${status}.`);

    await loadDrivers();
    await viewDriver(driverId);
  }


  /* =========================
     UPDATE DRIVER APPROVAL
  ========================= */

  async function updateDriverApproval(driverId, status) {
    const client = getClient();

    if (status === "approved") {
      const docs = state.documents.filter(d =>
        d.driver_id === driverId
      );

      const allApproved = REQUIRED_DOCS.every(type =>
        docs.some(doc =>
          doc.document_type === type &&
          doc.status === "approved"
        )
      );

      if (!allApproved) {
        notify("Approve all 4 required KYC documents first.");
        return;
      }
    }

    const { error } = await client
      .from("driver_profiles")
      .update({ approval_status: status })
      .eq("id", driverId);

    if (error) throw error;

    notify(`Driver ${status}.`);

    closeDialog();
    await loadDrivers();
    renderDrivers();
  }


  /* =========================
     LOGOUT
  ========================= */

  async function logout() {
    const client = getClient();

    await client.auth.signOut();

    window.location.href = "login.html";
  }


  /* =========================
     BUTTON ACTION HANDLER
  ========================= */

  document.addEventListener("click", async event => {
    const pageButton = event.target.closest("[data-page]");

    if (pageButton) {
      navigate(pageButton.dataset.page);
      return;
    }

    const button = event.target.closest("[data-action]");

    if (!button) return;

    const action = button.dataset.action;
    const id = button.dataset.id;
    const type = button.dataset.type;

    try {
      switch (action) {
        case "refresh-current":
          await renderCurrentPage();
          break;

        case "go-rides":
          navigate("rides");
          break;

        case "view-driver":
          await viewDriver(id);
          break;

        case "open-document":
          await openDocument(id, type);
          break;

        case "approve-doc":
          await updateDocument(id, type, "approved");
          break;

        case "reject-doc":
          await updateDocument(id, type, "rejected");
          break;

        case "approve-driver":
          await updateDriverApproval(id, "approved");
          break;

        case "reject-driver":
          await updateDriverApproval(id, "rejected");
          break;

        case "recover-kyc":
          button.disabled = true;
          button.textContent = "Recovering...";

          try {
            await loadDrivers();
            await recoverDriverKyc(id);
          } finally {
            button.disabled = false;
            button.textContent = "Recover Previous KYC Documents";
          }
          break;

        case "close-dialog":
          closeDialog();
          break;

        case "logout":
          await logout();
          break;
      }
    } catch (error) {
      console.error("Admin action error:", error);
      showError(error.message || "Something went wrong.");
    }
  });


  /* =========================
     SEARCH HANDLER
  ========================= */

  document.addEventListener("input", event => {
    if (event.target.matches("[data-search]")) {
      const page = event.target.dataset.search;
      const value = event.target.value;

      if (page === "riders") {
        renderRiders(value);
      } else if (page === "drivers") {
        renderDrivers(value);
      }

      const searchInput = document.querySelector(
        `[data-search="${page}"]`
      );

      if (searchInput) {
        searchInput.focus();
        searchInput.value = value;

        const length = value.length;
        searchInput.setSelectionRange(length, length);
      }
    }
  });


  /* =========================
     RIDE FILTER HANDLER
  ========================= */

  document.addEventListener("change", event => {
    if (event.target.matches("[data-ride-filter]")) {
      renderRides(event.target.value);
    }
  });


  /* =========================
     HASH NAVIGATION
  ========================= */

  window.addEventListener("hashchange", () => {
    const page = window.location.hash.replace("#", "") || "dashboard";
    navigate(page, false);
  });


  /* =========================
     INITIALIZE ADMIN
  ========================= */

  async function init() {
    try {
      const isAdmin = await verifyAdmin();

      if (!isAdmin) {
        window.location.href = "login.html";
        return;
      }

      const app = $("#adminApp");
      const checking = $("#adminChecking");

      if (app) app.style.display = "";
      if (checking) checking.style.display = "none";

      const logoutButton = $('[data-action="logout"]');

      if (logoutButton) {
        logoutButton.addEventListener("click", logout);
      }

      const initialPage =
        window.location.hash.replace("#", "") || "dashboard";

      navigate(initialPage);

    } catch (error) {
      console.error("Admin initialization error:", error);
      showError(error.message || "Admin initialization failed.");
    }
  }


  init();

})();