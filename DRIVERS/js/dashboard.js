
/* =========================================
   CHARDHO GO+ DRIVER DASHBOARD
   GPS + RIDES + SECURE OTP VERIFICATION
========================================= */

const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

const client = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = selector => document.querySelector(selector);

function money(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

function toast(message) {
  const element = document.createElement("div");
  element.className = "toast";
  element.textContent = message;
  document.body.appendChild(element);
  setTimeout(() => element.remove(), 3000);
}

function normalizeVehicle(value) {
  const vehicle = String(value || "").trim().toLowerCase();

  if (vehicle.includes("bike")) return "bike";
  if (vehicle.includes("auto")) return "auto";
  if (vehicle.includes("car")) return "car";

  return vehicle;
}

document.addEventListener("DOMContentLoaded", async () => {

  const loginURL = "../login/index.html";

  const requiredDocuments = [
    "aadhaar",
    "driving_license",
    "vehicle_rc",
    "vehicle_insurance"
  ];

  let currentDriver = null;
  let currentVehicleType = "";
  let isOnline = false;
  let activeRide = null;

  let rideRefreshTimer = null;
  let gpsWatchId = null;
  let rideChannel = null;
  let subscribedRideId = null;

  let isLoadingRides = false;
  let isLoadingActiveRide = false;
  let lastGpsSave = 0;
  let isVerifyingOTP = false;

  const notes = [
    "Welcome to CHARDHO GO+ Driver!",
    "Your driver account is approved.",
    "Your KYC documents are verified."
  ];

  // =====================================
  // ACCESS SCREEN
  // =====================================

  function showAccessScreen(title, message, reason = "") {

    if ($(".side")) $(".side").style.display = "none";
    if ($(".main")) $(".main").style.display = "none";

    const screen = document.createElement("div");

    screen.style.cssText = `
      min-height:100vh;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:20px;
      background:#f5f6fa;
      font-family:Arial,sans-serif;
    `;

    const card = document.createElement("div");

    card.style.cssText = `
      max-width:460px;
      width:100%;
      background:white;
      padding:30px;
      border-radius:16px;
      text-align:center;
    `;

    const heading = document.createElement("h2");
    heading.textContent = title;

    const description = document.createElement("p");
    description.textContent = message;

    card.append(heading, description);

    if (reason) {
      const reasonText = document.createElement("p");
      reasonText.textContent = "Reason: " + reason;
      card.appendChild(reasonText);
    }

    const logout = document.createElement("button");
    logout.textContent = "Logout";
    logout.className = "btn";

    logout.onclick = async () => {
      await client.auth.signOut();
      window.location.replace(loginURL);
    };

    card.appendChild(logout);
    screen.appendChild(card);
    document.body.appendChild(screen);
  }

  // =====================================
  // NOTIFICATIONS
  // =====================================

  function paintNotes() {

    const list = $("#nlist");
    const count = $("#ncount");

    if (!list || !count) return;

    list.replaceChildren();

    notes.forEach(message => {
      const item = document.createElement("li");
      item.textContent = message;
      list.appendChild(item);
    });

    count.textContent = notes.length;
  }

  // =====================================
  // RIDER LOCATION
  // =====================================

  function showRiderLocation(ride) {

    let info = document.getElementById("riderLiveInfo");

    if (!info) {

      info = document.createElement("div");
      info.id = "riderLiveInfo";

      info.style.cssText = `
        margin-top:12px;
        padding:14px;
        background:#f1f5f9;
        border-radius:10px;
        line-height:1.7;
      `;

      const mapElement = $("#map");

      if (mapElement) mapElement.after(info);
      else if ($("#req")) $("#req").before(info);
    }

    info.replaceChildren();

    const heading = document.createElement("strong");
    heading.textContent = "Rider Live Location";
    info.appendChild(heading);

    if (ride.rider_latitude == null ||
        ride.rider_longitude == null) {

      const waiting = document.createElement("p");
      waiting.textContent = "Waiting for rider location...";
      info.appendChild(waiting);
      return;
    }

    const latitude = Number(ride.rider_latitude);
    const longitude = Number(ride.rider_longitude);

    const coordinates = document.createElement("p");

    coordinates.textContent =
      "Latitude: " + latitude.toFixed(5) +
      " | Longitude: " + longitude.toFixed(5);

    const link = document.createElement("a");

    link.href =
      "https://www.google.com/maps?q=" +
      encodeURIComponent(latitude + "," + longitude);

    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Open Rider Location in Google Maps";

    info.append(heading, coordinates, link);
  }

  // =====================================
  // ONGOING RIDE UI
  // =====================================

  function showOngoingRide(ride) {

    const section = $("#driverOngoingRide");
    const details = $("#driverOngoingDetails");

    if (!section || !details) return;

    details.textContent =
      "Pickup: " + ride.pickup_location +
      " | Destination: " + ride.drop_location +
      " | Vehicle: " + ride.vehicle_type;

    section.style.display = "block";

    $("#driverOtpSection").style.display = "none";
  }

  // =====================================
  // OTP UI
  // =====================================

  function updateOTPSection(ride) {

    const section = $("#driverOtpSection");
    const message = $("#driverOtpMessage");
    const ongoing = $("#driverOngoingRide");

    if (!section) return;

    if (ride.booking_status === "ongoing") {
      showOngoingRide(ride);
      return;
    }

    if (ride.booking_status !== "accepted") {
      section.style.display = "none";
      return;
    }

    section.style.display = "block";

    if (message) {
      message.textContent =
        "Ask the rider for the 6-digit OTP and enter it here.";
    }

    if (ongoing) ongoing.style.display = "none";
  }

  // =====================================
  // OTP VERIFICATION
  // =====================================

async function verifyDriverOTP() {

  if (isVerifyingOTP) return;

  if (!activeRide || activeRide.booking_status !== "accepted") {
    toast("No accepted ride available for OTP verification.");
    return;
  }

  const input = $("#driverOtpInput");
  const result = $("#driverOtpResult");
  const button = $("#verifyDriverOtp");

  const otp = input?.value.trim();

  if (!/^\d{6}$/.test(otp || "")) {
    toast("Please enter a valid 6-digit OTP.");
    return;
  }

  isVerifyingOTP = true;
  button.disabled = true;
  button.textContent = "Verifying...";

  try {

    const { data, error } = await client.rpc(
      "verify_driver_ride_otp",
      {
        p_booking_id: activeRide.id,
        p_otp: otp
      }
    );

    if (error) throw error;

    if (data !== true) {
      result.textContent =
        "Incorrect or expired OTP. Please try again.";

      result.style.color = "#c0392b";
      toast("OTP verification failed.");
      return;
    }

    result.textContent = "OTP verified successfully!";
    result.style.color = "#1f9d6b";

    input.value = "";

    toast("Ride started successfully!");

    notes.unshift("Rider OTP verified. Ride started.");
    paintNotes();

    // Redirect to ongoing ride screen after OTP success
    window.location.href =
      "../ride/ongoing.html?booking_id=" +
      encodeURIComponent(activeRide.id);

    return;

  } catch (error) {

    console.error("OTP verification error:", error);

    result.textContent = error.message;
    result.style.color = "#c0392b";

    toast("OTP verification failed: " + error.message);

  } finally {

    isVerifyingOTP = false;
    button.disabled = false;
    button.textContent = "Verify OTP";
  }
}



  // =====================================
  // REALTIME
  // =====================================

  function removeRideChannel() {

    if (rideChannel) {
      client.removeChannel(rideChannel);
      rideChannel = null;
    }

    subscribedRideId = null;
  }

  function subscribeToActiveRide() {

    if (!activeRide) return;

    const rideId = activeRide.id;

    if (rideChannel && subscribedRideId === rideId) return;

    removeRideChannel();

    subscribedRideId = rideId;

    rideChannel = client
      .channel("driver-ride-" + rideId)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "bookings",
          filter: "id=eq." + rideId
        },
        async payload => {

          const updatedRide = payload.new;

          if (updatedRide.booking_status === "cancelled") {

            toast("Rider cancelled this ride.");

            activeRide = null;
            removeRideChannel();

            await loadRideRequests();
            return;
          }

          if (updatedRide.booking_status === "completed") {

            toast("Ride completed.");

            activeRide = null;
            removeRideChannel();

            await loadRideRequests();
            return;
          }

          activeRide = {
            ...activeRide,
            ...updatedRide
          };

          showRiderLocation(activeRide);
          updateOTPSection(activeRide);

          if (activeRide.booking_status === "ongoing") {
            showOngoingRide(activeRide);
          }
        }
      )
      .subscribe();
  }

  // =====================================
  // LOAD ACTIVE RIDE
  // =====================================

async function loadActiveRide() {

  if (isLoadingActiveRide || !currentDriver) return;

  isLoadingActiveRide = true;

  try {

    const { data, error } = await client
      .from("bookings")
      .select(`
        id,
        pickup_location,
        drop_location,
        vehicle_type,
        booking_status,
        rider_latitude,
        rider_longitude,
        driver_id,
        created_at
      `)
      .eq("driver_id", currentDriver.id)
      .in("booking_status", ["accepted", "ongoing"])
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) throw error;

    const previousRideId = activeRide?.id || null;

    activeRide = data?.[0] || null;

    if (activeRide) {

      // If ride is already ongoing, open the separate ride screen
      if (activeRide.booking_status === "ongoing") {

        window.location.href =
          "../ride/ongoing.html?booking_id=" +
          encodeURIComponent(activeRide.id);

        return;
      }

      if ($("#gps")) {
        $("#gps").textContent =
          "Active Ride: " +
          activeRide.pickup_location +
          " → " +
          activeRide.drop_location;
      }

      showRiderLocation(activeRide);
      updateOTPSection(activeRide);

      if (previousRideId !== activeRide.id) {
        removeRideChannel();
      }

      subscribeToActiveRide();

    } else {

      removeRideChannel();

      $("#driverOtpSection").style.display = "none";
      $("#driverOngoingRide").style.display = "none";

      if ($("#gps")) {
        $("#gps").textContent =
          "No active ride. Waiting for ride acceptance.";
      }

      const info = $("#riderLiveInfo");
      if (info) info.textContent = "No active ride.";
    }

  } catch (error) {

    console.error("Active ride error:", error);
    toast("Active ride loading failed: " + error.message);

  } finally {

    isLoadingActiveRide = false;
  }
}

  // =====================================
  // DRIVER GPS
  // =====================================

  async function saveDriverLocation(position) {

    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;
    const accuracy = Math.round(position.coords.accuracy);

    if ($("#gps")) {
      $("#gps").textContent =
        "Latitude: " + latitude.toFixed(5) +
        " | Longitude: " + longitude.toFixed(5) +
        " | Accuracy: " + accuracy + " m";
    }

    // Update driver location on live map
if (window.updateDriverMapLocation) {
  window.updateDriverMapLocation(latitude, longitude);
}

    if (!activeRide || !isOnline) return;

    const now = Date.now();

    if (now - lastGpsSave < 5000) return;

    lastGpsSave = now;

    const { error } = await client
      .from("bookings")
      .update({
        driver_latitude: latitude,
        driver_longitude: longitude,
        driver_location_updated_at: new Date().toISOString()
      })
      .eq("id", activeRide.id)
      .eq("driver_id", currentDriver.id)
      .in("booking_status", ["accepted", "ongoing"]);

    if (error) {
      console.error("Driver GPS error:", error);
      toast("GPS save failed: " + error.message);
    }
  }

  function startDriverGPS() {

    if (!navigator.geolocation) {
      $("#gps").textContent = "GPS not supported.";
      return;
    }

    if (gpsWatchId !== null) return;

    gpsWatchId = navigator.geolocation.watchPosition(
      saveDriverLocation,
      error => {
        $("#gps").textContent = "GPS error: " + error.message;
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000
      }
    );
  }

  function stopDriverGPS() {

    if (gpsWatchId !== null) {
      navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = null;
    }
  }

  // =====================================
  // RIDE REQUEST MESSAGE
  // =====================================

  const requestContainer = $("#req");

  function showRideMessage(message) {

    if (!requestContainer) return;

    requestContainer.replaceChildren();

    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    paragraph.style.textAlign = "center";

    requestContainer.appendChild(paragraph);
  }

  // =====================================
  // RIDE REQUEST CARD
  // =====================================

  function createRideCard(ride) {

    const card = document.createElement("div");

    card.style.cssText = `
      background:#fff;
      padding:18px;
      margin:12px 0;
      border-radius:14px;
      border:1px solid #e5e7eb;
    `;

    const heading = document.createElement("h3");
    heading.textContent = "New Ride Request";

    const details = document.createElement("div");
    details.style.lineHeight = "1.9";

    const fields = [
      ["Pickup", ride.pickup_location],
      ["Destination", ride.drop_location],
      ["Vehicle", ride.vehicle_type],
      ["Distance", ride.distance_km == null
        ? "Not available" : ride.distance_km + " km"],
      ["Estimated Fare", money(ride.estimated_fare)],
      ["Payment", ride.payment_method],
      ["Ride Time", ride.ride_time === "schedule" && ride.scheduled_at
        ? new Date(ride.scheduled_at).toLocaleString("en-IN")
        : "Ride Now"]
    ];

    fields.forEach(([label, value]) => {

      const line = document.createElement("p");

      const strong = document.createElement("strong");
      strong.textContent = label + ": ";

      line.append(
        strong,
        document.createTextNode(String(value ?? "Not available"))
      );

      details.appendChild(line);
    });

    const acceptButton = document.createElement("button");

    acceptButton.type = "button";
    acceptButton.className = "btn";
    acceptButton.textContent = "Accept Ride";

    acceptButton.style.width = "100%";

    acceptButton.onclick = async () => {

      acceptButton.disabled = true;
      acceptButton.textContent = "Accepting...";

      try {

        await loadActiveRide();

        if (activeRide) {
          toast("You already have an active ride.");
          return;
        }

        if (normalizeVehicle(ride.vehicle_type) !== currentVehicleType) {
          toast("Vehicle does not match.");
          return;
        }

        const { data, error } = await client
          .from("bookings")
          .update({
            driver_id: currentDriver.id,
            booking_status: "accepted",
            updated_at: new Date().toISOString()
          })
          .eq("id", ride.id)
          .eq("booking_status", "pending")
          .is("driver_id", null)
          .select("id");

        if (error) throw error;

        if (!data || data.length === 0) {
          toast("This ride was already accepted.");
          await loadRideRequests();
          return;
        }

        toast("Ride accepted successfully!");

        notes.unshift("You accepted a new ride.");
        paintNotes();

        await loadActiveRide();
        await loadRideRequests();

      } catch (error) {

        console.error(error);
        toast("Unable to accept ride: " + error.message);

      } finally {

        acceptButton.disabled = false;
        acceptButton.textContent = "Accept Ride";
      }
    };

    card.append(heading, details, acceptButton);

    return card;
  }

  // =====================================
  // LOAD RIDE REQUESTS
  // =====================================

  async function loadRideRequests() {

    if (isLoadingRides || !currentDriver) return;

    isLoadingRides = true;

    try {

      if (!isOnline) {
        showRideMessage("Go online to receive ride requests.");
        return;
      }

      if (activeRide) {

        requestContainer.replaceChildren();

        const card = document.createElement("div");
        card.style.cssText =
          "padding:18px;border-radius:12px;background:#e9f8f0;line-height:1.8";

        const heading = document.createElement("h3");
        heading.textContent = "Your Active Ride";

        const pickup = document.createElement("p");
        pickup.textContent = "Pickup: " + activeRide.pickup_location;

        const destination = document.createElement("p");
        destination.textContent = "Destination: " + activeRide.drop_location;

        const vehicle = document.createElement("p");
        vehicle.textContent = "Vehicle: " + activeRide.vehicle_type;

        const status = document.createElement("p");
        status.textContent = "Status: " + activeRide.booking_status;

        card.append(heading, pickup, destination, vehicle, status);
        requestContainer.appendChild(card);

        return;
      }

      const { data: rides, error } = await client
        .from("bookings")
        .select(`
          id,
          pickup_location,
          drop_location,
          vehicle_type,
          distance_km,
          estimated_fare,
          ride_time,
          scheduled_at,
          payment_method,
          created_at
        `)
        .eq("booking_status", "pending")
        .is("driver_id", null)
        .ilike("vehicle_type", currentVehicleType)
        .order("created_at", { ascending: true });

      if (error) throw error;

      requestContainer.replaceChildren();

      if (!rides || rides.length === 0) {
        showRideMessage(
          "No new " + currentVehicleType.toUpperCase() +
          " ride requests. Waiting..."
        );
        return;
      }

      rides.forEach(ride => {
        requestContainer.appendChild(createRideCard(ride));
      });

    } catch (error) {

      console.error("Ride loading error:", error);

      showRideMessage("Unable to load rides: " + error.message);

    } finally {

      isLoadingRides = false;
    }
  }

  // =====================================
  // INITIALIZATION
  // =====================================

  try {

    const { data: sessionData, error: sessionError } =
      await client.auth.getSession();

    if (sessionError) throw sessionError;

    if (!sessionData.session) {
      window.location.replace(loginURL);
      return;
    }

    const user = sessionData.session.user;

    if (user.user_metadata?.account_type !== "driver") {
      await client.auth.signOut();
      window.location.replace(loginURL);
      return;
    }

    currentDriver = user;

    const { data: driver, error: profileError } = await client
      .from("driver_profiles")
      .select("id,full_name,vehicle_type,approval_status,is_online")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!driver) {
      showAccessScreen("Driver Profile Not Found", "Driver profile not found.");
      return;
    }

    if (driver.approval_status !== "approved") {
      showAccessScreen("Application Under Review", "Driver not approved.");
      return;
    }

    currentVehicleType = normalizeVehicle(driver.vehicle_type);

    if (!["bike", "auto", "car"].includes(currentVehicleType)) {
      showAccessScreen("Vehicle Type Not Set", "Invalid vehicle type.");
      return;
    }

    const { data: documents, error: kycError } = await client
      .from("driver_kyc_documents")
      .select("document_type,status,rejection_reason")
      .eq("driver_id", user.id);

    if (kycError) throw kycError;

    const documentMap = new Map(
      (documents || []).map(doc => [doc.document_type, doc])
    );

    const missingDocs = requiredDocuments.filter(
      type => !documentMap.has(type)
    );

    if (missingDocs.length) {
      showAccessScreen(
        "KYC Documents Incomplete",
        "Missing: " + missingDocs.join(", ")
      );
      return;
    }

    const rejectedDoc = requiredDocuments
      .map(type => documentMap.get(type))
      .find(doc => doc.status === "rejected");

    if (rejectedDoc) {
      showAccessScreen(
        "KYC Verification Rejected",
        "One or more documents were rejected.",
        rejectedDoc.rejection_reason || ""
      );
      return;
    }

    const allKycApproved = requiredDocuments.every(
      type => documentMap.get(type)?.status === "approved"
    );

    if (!allKycApproved) {
      showAccessScreen(
        "KYC Under Review",
        "Your KYC documents are still being verified."
      );
      return;
    }

    $("#hello").textContent =
      "Namaste, " + driver.full_name + " · " +
      currentVehicleType.toUpperCase();

    $("#kyc").textContent = "Approved";
    $("#e").textContent = money(0);
    $("#r").textContent = "0";
    $("#rt").textContent = "0.0 ★";

    paintNotes();

    $("#bell").onclick = () => {
      $("#npanel").classList.toggle("show");
    };

    $("#sosBtn").onclick = () => {
      $("#sosModal").classList.add("show");
    };

    $("#sosClose").onclick = () => {
      $("#sosModal").classList.remove("show");
    };

    $("#sosSend").onclick = () => {
      $("#sosModal").classList.remove("show");
      toast("SOS service is not connected yet.");
    };

    const logoutButton = document.createElement("button");
    logoutButton.className = "btn ghost";
    logoutButton.textContent = "Logout";

    $(".tools").appendChild(logoutButton);

    logoutButton.onclick = async () => {

      stopDriverGPS();
      removeRideChannel();

      if (rideRefreshTimer) clearInterval(rideRefreshTimer);

      await client.auth.signOut();
      window.location.replace(loginURL);
    };

    isOnline = driver.is_online === true;

    $("#online").classList.toggle("on", isOnline);
    $("#onlbl").textContent = isOnline ? "Online" : "Offline";

    await loadActiveRide();

    if (isOnline) startDriverGPS();

    await loadRideRequests();

    $("#online").onclick = async () => {

      $("#online").style.pointerEvents = "none";

      try {

        const { data, error } = await client.rpc(
          "set_driver_online",
          { p_online: !isOnline }
        );

        if (error) throw error;

        isOnline = data === true;

        $("#online").classList.toggle("on", isOnline);
        $("#onlbl").textContent = isOnline ? "Online" : "Offline";

        if (isOnline) {
          startDriverGPS();
          await loadActiveRide();
        } else {
          stopDriverGPS();
          removeRideChannel();
        }

        toast(isOnline ? "You are now Online!" : "You are now Offline!");

        await loadRideRequests();

      } catch (error) {

        console.error(error);
        toast(error.message);

      } finally {

        $("#online").style.pointerEvents = "auto";
      }
    };

    $("#verifyDriverOtp").addEventListener(
      "click",
      verifyDriverOTP
    );

    $("#driverOtpInput").addEventListener("keydown", event => {
      if (event.key === "Enter") verifyDriverOTP();
    });

    $("#rev").textContent = "No reviews yet.";

    rideRefreshTimer = setInterval(async () => {
      await loadActiveRide();
      await loadRideRequests();
    }, 5000);

    client.auth.onAuthStateChange(event => {

      if (event === "SIGNED_OUT") {

        stopDriverGPS();
        removeRideChannel();

        if (rideRefreshTimer) clearInterval(rideRefreshTimer);

        window.location.replace(loginURL);
      }
    });

  } catch (error) {

    console.error("Dashboard error:", error);

    showAccessScreen(
      "Unable to Verify Account",
      "Please try again later.",
      error.message || String(error)
    );
  }

});
