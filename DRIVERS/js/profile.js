
const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

const client = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", async () => {
  const loginURL = "../login/index.html";

  // Check driver login
  const { data: sessionData, error: sessionError } =
    await client.auth.getSession();

  if (sessionError || !sessionData.session) {
    window.location.replace(loginURL);
    return;
  }

  const user = sessionData.session.user;

  if (user.user_metadata?.account_type !== "driver") {
    await client.auth.signOut();
    window.location.replace(loginURL);
    return;
  }

  // Fetch driver profile
  const { data: driver, error } = await client
    .from("driver_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !driver) {
    alert("Unable to load driver profile: " + (error?.message || "Profile not found"));
    return;
  }

  // Display profile details
  $("hello").textContent = "Welcome, " + driver.full_name;
  $("name").value = driver.full_name || "";
  $("phone").value = driver.mobile_number || "";
  $("email").value = driver.email || user.email || "";
  $("city").value = driver.city || "";
  $("veh").value = driver.vehicle_type || "";
  $("vno").value = driver.vehicle_registration || "";

  // KYC status
  $("docs").textContent =
    "Account verification: " +
    (driver.approval_status || "pending").toUpperCase() +
    ". Document upload will be enabled after secure storage setup.";

  // Load saved settings
  $("snd").checked = localStorage.getItem("driver_sound") === "true";
  $("ec").value = localStorage.getItem("driver_emergency_contact") || "";

  $("snd").addEventListener("change", () => {
    localStorage.setItem("driver_sound", $("snd").checked);
  });

  $("ec").addEventListener("change", () => {
    localStorage.setItem("driver_emergency_contact", $("ec").value.trim());
  });

  // Save editable profile fields
  $("save").addEventListener("click", async () => {
    const button = $("save");
    button.disabled = true;
    button.textContent = "Saving...";

    try {
      const updates = {
        full_name: $("name").value.trim(),
        city: $("city").value.trim()
      };

      if (updates.full_name.length < 3 || !updates.city) {
        throw new Error("Enter a valid name and city.");
      }

      const { error: updateError } = await client
        .from("driver_profiles")
        .update(updates)
        .eq("id", user.id);

      if (updateError) throw updateError;

      $("hello").textContent = "Welcome, " + updates.full_name;
      alert("Profile updated successfully!");
    } catch (err) {
      alert("Update failed: " + err.message);
    } finally {
      button.disabled = false;
      button.textContent = "Save changes";
    }
  });

  // Notifications panel
  $("bell").addEventListener("click", () => {
    $("npanel").classList.toggle("show");
  });

  $("nlist").textContent = "";
  const notification = document.createElement("li");
  notification.textContent =
    "Welcome to CHARDHO GO+ Driver. Account status: " +
    (driver.approval_status || "pending");
  $("nlist").appendChild(notification);
  $("ncount").textContent = "1";

  // SOS is not connected to a real emergency service yet
  $("sosBtn").addEventListener("click", () => {
    $("sosModal").classList.add("show");
  });

  $("sosClose").addEventListener("click", () => {
    $("sosModal").classList.remove("show");
  });

  $("sosSend").addEventListener("click", () => {
    $("sosModal").classList.remove("show");
    alert("SOS service is not connected yet. Please call local emergency services if needed.");
  });

  // Support ticket is not connected to a backend yet
  $("ticket").addEventListener("click", () => {
    const message = $("msg").value.trim();

    if (!message) {
      alert("Please describe your issue first.");
      return;
    }

    alert("Support ticket backend is not connected yet.");
  });

  // Logout
  $("logout").addEventListener("click", async () => {
    const { error: logoutError } = await client.auth.signOut();

    if (logoutError) {
      alert(logoutError.message);
      return;
    }

    window.location.replace(loginURL);
  });

  // Online switch remains unavailable until ride backend is ready
  $("online").addEventListener("click", () => {
    alert("Online mode will be enabled after ride backend setup.");
  });

  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      window.location.replace(loginURL);
    }
  });
});
