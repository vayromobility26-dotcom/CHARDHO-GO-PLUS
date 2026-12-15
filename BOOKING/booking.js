/* ==========================================
   CHARDHO GO+ | BOOKING.JS
   Rider Booking - Supabase Integration
   Actual Road Distance + Dynamic Fare
========================================== */

(() => {
  "use strict";

  // 1. SUPABASE CONNECTION
  const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";

  const SUPABASE_ANON_KEY =
    "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9X9HX";

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

  // 2. ELEMENTS
  const pickupInput = document.getElementById("pickupLocation");
  const destinationInput = document.getElementById("destinationLocation");
  const currentLocationBtn = document.getElementById("useCurrentLocation");
  const bookButton = document.getElementById("bookRideButton");

  const summaryPickup = document.getElementById("summaryPickup");
  const summaryDestination = document.getElementById("summaryDestination");
  const summaryVehicle = document.getElementById("summaryVehicle");
  const summaryVehicleIcon = document.getElementById("summaryVehicleIcon");
  const summaryVehicleInfo = document.getElementById("summaryVehicleInfo");
  const summaryDistance = document.getElementById("summaryDistance");
  const summaryDuration = document.getElementById("summaryDuration");
  const summaryFare = document.getElementById("summaryFare");
  const totalFare = document.getElementById("totalFare");

  const scheduleFields = document.getElementById("scheduleFields");
  const scheduleDate = document.getElementById("scheduleDate");
  const scheduleTime = document.getElementById("scheduleTime");

  // 3. VEHICLE DETAILS
  const vehicles = {
    bike: {
      name: "Bike",
      icon: "🏍️",
      info: "Quick & affordable",
      rate: 9
    },

    auto: {
      name: "Auto",
      icon: "🛺",
      info: "Comfortable ride",
      rate: 16
    },

    mini: {
      name: "Mini Cab",
      icon: "🚗",
      info: "Everyday travel",
      rate: 12
    },

    sedan: {
      name: "Sedan",
      icon: "🚘",
      info: "Extra comfort",
      rate: 12
    }
  };

  // 4. VARIABLES
  let selectedVehicle = "bike";
  let currentUser = null;

  let estimatedDistance = 0;
  let estimatedDuration = 0;
  let estimatedFare = 0;

  let routeForLocations = "";
  let routeRequestId = 0;
  let routeDebounce = null;
  let routeIsLoading = false;

  let bookingInProgress = false;

  // 5. MESSAGE DISPLAY
  function showMessage(message, type = "info") {

    let box = document.getElementById("bookingMessage");

    if (!box) {
      box = document.createElement("div");
      box.id = "bookingMessage";

      Object.assign(box.style, {
        padding: "14px",
        margin: "15px 0",
        borderRadius: "10px",
        fontSize: "14px",
        fontWeight: "600",
        display: "none"
      });

      bookButton.parentElement.insertBefore(box, bookButton);
    }

    box.textContent = message;
    box.style.display = "block";

    box.style.color =
      type === "error" ? "#b42318" : "#176b42";

    box.style.background =
      type === "error" ? "#fee4e2" : "#dcfce7";
  }

  // 6. AUTHENTICATION
  async function checkLogin() {

    const { data, error } = await client.auth.getSession();

    if (error) {
      throw error;
    }

    currentUser = data.session?.user || null;

    if (!currentUser) {

      showMessage(
        "Please login as a rider before booking.",
        "error"
      );

      bookButton.disabled = true;
      bookButton.textContent = "Login Required";

      return false;
    }

    return true;
  }

  // 7. ROUTE HELPERS
  function currentRouteKey() {

    return `${pickupInput.value.trim().toLowerCase()}|${destinationInput.value.trim().toLowerCase()}`;

  }

  function clearRoute() {

    routeForLocations = "";
    estimatedDistance = 0;
    estimatedDuration = 0;
    estimatedFare = 0;

  }

  // 8. CALCULATE ACTUAL ROAD DISTANCE
  async function calculateRoute() {

    const pickup = pickupInput.value.trim();
    const destination = destinationInput.value.trim();

    if (!pickup || !destination) {
      throw new Error(
        "Please enter pickup and drop locations."
      );
    }

    if (pickup.toLowerCase() === destination.toLowerCase()) {
      throw new Error(
        "Pickup and drop locations cannot be the same."
      );
    }

    const requestId = ++routeRequestId;
    const requestedKey = currentRouteKey();

    routeIsLoading = true;
    updateSummary();

    try {

      const { data, error } = await client.functions.invoke(
        "calculate-distance",
        {
          body: {
            pickup: pickup,
            destination: destination
          }
        }
      );

      if (error) {
        throw error;
      }

      // Ignore old responses
      if (
        requestId !== routeRequestId ||
        requestedKey !== currentRouteKey()
      ) {
        return false;
      }

      if (!data || data.success !== true) {
        throw new Error(
          data?.error || "Unable to calculate road distance."
        );
      }

      const distance = Number(data.distance_km);
      const duration = Number(data.duration_minutes);

      if (
        !Number.isFinite(distance) ||
        distance <= 0 ||
        !Number.isFinite(duration) ||
        duration < 0
      ) {
        throw new Error(
          "Invalid distance received from route service."
        );
      }

      estimatedDistance = distance;
      estimatedDuration = Math.round(duration);

      routeForLocations = requestedKey;

      return true;

    } finally {

      if (requestId === routeRequestId) {

        routeIsLoading = false;
        updateSummary();

      }

    }
  }

  // 9. AUTOMATIC ROUTE CALCULATION
  function scheduleRouteCalculation() {

    clearTimeout(routeDebounce);

    // Cancel older route requests
    ++routeRequestId;

    routeIsLoading = false;

    clearRoute();

    const pickup = pickupInput.value.trim();
    const destination = destinationInput.value.trim();

    updateSummary();

    if (
      !pickup ||
      !destination ||
      pickup.toLowerCase() === destination.toLowerCase()
    ) {
      return;
    }

    routeDebounce = setTimeout(async () => {

      try {

        await calculateRoute();

      } catch (error) {

        console.error(
          "ROUTE CALCULATION ERROR:",
          error
        );

        showMessage(
          error.message || "Unable to calculate route distance.",
          "error"
        );

      }

    }, 1200);

  }

  // 10. UPDATE SUMMARY AND FARE
  function updateSummary() {

    const pickup = pickupInput.value.trim();
    const destination = destinationInput.value.trim();

    summaryPickup.textContent =
      pickup || "Not selected";

    summaryDestination.textContent =
      destination || "Not selected";

    const vehicle = vehicles[selectedVehicle];

    summaryVehicle.textContent = vehicle.name;
    summaryVehicleIcon.textContent = vehicle.icon;
    summaryVehicleInfo.textContent = vehicle.info;

    if (routeIsLoading) {

      summaryDistance.textContent = "Calculating...";
      summaryDuration.textContent = "—";
      summaryFare.textContent = "Calculating...";
      totalFare.textContent = "Calculating...";

      [
        "bikeFare",
        "autoFare",
        "miniFare",
        "sedanFare"
      ].forEach(id => {

        document.getElementById(id).textContent = "…";

      });

      return;
    }

    if (
      !routeForLocations ||
      estimatedDistance <= 0 ||
      routeForLocations !== currentRouteKey()
    ) {

      estimatedFare = 0;

      summaryDistance.textContent = "—";
      summaryDuration.textContent = "—";
      summaryFare.textContent = "—";
      totalFare.textContent = "—";

      [
        "bikeFare",
        "autoFare",
        "miniFare",
        "sedanFare"
      ].forEach(id => {

        document.getElementById(id).textContent = "—";

      });

      return;
    }

    // Selected vehicle fare
    estimatedFare = Math.round(
      estimatedDistance * vehicle.rate
    );

    summaryDistance.textContent =
      estimatedDistance.toFixed(1) + " km";

    summaryDuration.textContent =
      estimatedDuration + " min";

    summaryFare.textContent =
      "₹ " + estimatedFare;

    totalFare.textContent =
      "₹ " + estimatedFare;

    // All vehicle fares
    document.getElementById("bikeFare").textContent =
      "₹ " + Math.round(
        estimatedDistance * vehicles.bike.rate
      );

    document.getElementById("autoFare").textContent =
      "₹ " + Math.round(
        estimatedDistance * vehicles.auto.rate
      );

    document.getElementById("miniFare").textContent =
      "₹ " + Math.round(
        estimatedDistance * vehicles.mini.rate
      );

    document.getElementById("sedanFare").textContent =
      "₹ " + Math.round(
        estimatedDistance * vehicles.sedan.rate
      );

  }

  // 11. VEHICLE SELECTION
  document.querySelectorAll(".vehicle-card").forEach(card => {

    card.addEventListener("click", () => {

      document.querySelectorAll(".vehicle-card").forEach(item => {

        item.classList.remove("active");

      });

      card.classList.add("active");

      selectedVehicle = card.dataset.vehicle;

      updateSummary();

    });

  });

  // 12. LOCATION INPUT
  pickupInput.addEventListener(
    "input",
    scheduleRouteCalculation
  );

  destinationInput.addEventListener(
    "input",
    scheduleRouteCalculation
  );

  // 13. CURRENT LOCATION
  currentLocationBtn.addEventListener("click", () => {

    if (!navigator.geolocation) {

      showMessage(
        "Location is not supported by this browser.",
        "error"
      );

      return;
    }

    currentLocationBtn.disabled = true;
    currentLocationBtn.textContent = "…";

    navigator.geolocation.getCurrentPosition(

      position => {

        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        pickupInput.value =
          latitude.toFixed(6) + ", " +
          longitude.toFixed(6);

        scheduleRouteCalculation();

        currentLocationBtn.disabled = false;
        currentLocationBtn.textContent = "◎";

        showMessage(
          "Current pickup location detected."
        );

      },

      error => {

        currentLocationBtn.disabled = false;
        currentLocationBtn.textContent = "◎";

        showMessage(
          error.message || "Unable to get your location.",
          "error"
        );

      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }

    );

  });

  // 14. RIDE TIME
  document.querySelectorAll(
    'input[name="rideTime"]'
  ).forEach(input => {

    input.addEventListener("change", () => {

      document.querySelectorAll(".time-option").forEach(option => {

        option.classList.remove("active");

      });

      input.closest(".time-option").classList.add("active");

      const scheduled = input.value === "schedule";

      scheduleFields.hidden = !scheduled;

    });

  });

  // 15. PAYMENT SELECTION
  document.querySelectorAll(
    'input[name="paymentMethod"]'
  ).forEach(input => {

    input.addEventListener("change", () => {

      document.querySelectorAll(".payment-option").forEach(option => {

        option.classList.remove("active");

      });

      input.closest(".payment-option").classList.add("active");

    });

  });

  // 16. DATE VALIDATION
  const today = new Date();

  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  scheduleDate.min = localToday;

  // 17. BOOK RIDE
  async function bookRide() {

    if (bookingInProgress) return;

    try {

      bookingInProgress = true;

      bookButton.disabled = true;
      bookButton.textContent = "Booking...";

      const loggedIn = await checkLogin();

      if (!loggedIn) return;

      const pickup = pickupInput.value.trim();
      const destination = destinationInput.value.trim();

      if (!pickup || !destination) {

        throw new Error(
          "Please enter pickup and drop locations."
        );

      }

      if (pickup.toLowerCase() === destination.toLowerCase()) {

        throw new Error(
          "Pickup and drop locations cannot be the same."
        );

      }

      const rideTime = document.querySelector(
        'input[name="rideTime"]:checked'
      )?.value;

      const paymentMethod = document.querySelector(
        'input[name="paymentMethod"]:checked'
      )?.value;

      if (!rideTime || !paymentMethod) {

        throw new Error(
          "Please select ride time and payment method."
        );

      }

      let scheduledAt = null;

      if (rideTime === "schedule") {

        if (!scheduleDate.value || !scheduleTime.value) {

          throw new Error(
            "Please select schedule date and time."
          );

        }

        scheduledAt = new Date(
          `${scheduleDate.value}T${scheduleTime.value}`
        ).toISOString();

        if (new Date(scheduledAt) <= new Date()) {

          throw new Error(
            "Please select a future date and time."
          );

        }

      }

      // Calculate route before booking
      clearTimeout(routeDebounce);

      if (
        routeForLocations !== currentRouteKey() ||
        estimatedDistance <= 0
      ) {

        showMessage(
          "Calculating actual road distance..."
        );

        const routeReady = await calculateRoute();

        if (
          !routeReady ||
          routeForLocations !== currentRouteKey()
        ) {

          throw new Error(
            "Could not confirm the route. Please check the locations and try again."
          );

        }

      }

      // Refresh session
      const {
        data: sessionData,
        error: sessionError
      } = await client.auth.getSession();

      if (sessionError) {
        throw sessionError;
      }

      const user = sessionData.session?.user;

      if (!user) {

        throw new Error(
          "Your login session expired. Please login again."
        );

      }

      // Calculate final fare
      estimatedFare = Math.round(
        estimatedDistance * vehicles[selectedVehicle].rate
      );

      // Booking data
      const bookingData = {

        customer_id: user.id,

        pickup_location: pickup,

        drop_location: destination,

        vehicle_type: selectedVehicle,

        distance_km: estimatedDistance,

        estimated_fare: estimatedFare,

        ride_time: rideTime,

        scheduled_at: scheduledAt,

        payment_method: paymentMethod

      };

      // Insert into Supabase
      const {
        data,
        error
      } = await client
        .from("bookings")
        .insert(bookingData)
        .select("id, booking_status")
        .single();

      if (error) {
        throw error;
      }

      showMessage(
        "Ride booked successfully! Booking ID: " + data.id
      );

      bookButton.textContent =
        "Booking Successful ✓";

      // Redirect to tracking page
      const params = new URLSearchParams({
        booking_id: data.id
      });

      setTimeout(() => {

        window.location.href =
          `../rider-ride-tracking.html?${params.toString()}`;

      }, 1800);

    } catch (error) {

      console.error(
        "BOOKING ERROR:",
        error
      );

      showMessage(
        error.message || "Unable to book your ride. Please try again.",
        "error"
      );

      bookButton.disabled = false;

      bookButton.innerHTML =
        'Confirm & Book Ride <span>→</span>';

    } finally {

      bookingInProgress = false;

    }

  }

  bookButton.addEventListener(
    "click",
    bookRide
  );

  // 18. INITIALIZE
  async function init() {

    try {

      updateSummary();

      const loggedIn = await checkLogin();

      if (!loggedIn) return;

      console.log(
        "CHARDHO GO+ BOOKING READY"
      );

      console.log(
        "RIDER ID:",
        currentUser.id
      );

    } catch (error) {

      console.error(
        "BOOKING INITIALIZATION ERROR:",
        error
      );

      showMessage(
        error.message,
        "error"
      );

    }

  }

  init();

})();