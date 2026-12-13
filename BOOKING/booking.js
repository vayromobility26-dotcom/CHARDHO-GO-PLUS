
/* ==========================================
   CHARDHO GO+ | BOOKING.JS
   Rider Booking - Supabase Integration
========================================== */

(() => {
  "use strict";

  // 1. SUPABASE CONNECTION
  const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";
  const SUPABASE_ANON_KEY =
    "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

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

  const mapContainer = document.getElementById("bookingMap");

  // 3. VEHICLE DETAILS - FIXED RATES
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

  let selectedVehicle = "bike";
  let currentUser = null;
  let estimatedDistance = 5;
  let estimatedDuration = 15;
  let estimatedFare = 0;
  let pickupCoordinates = null;
  let destinationCoordinates = null;
  let bookingInProgress = false;

  // 4. MESSAGE DISPLAY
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
    box.style.color = type === "error" ? "#b42318" : "#176b42";
    box.style.background =
      type === "error" ? "#fee4e2" : "#dcfce7";
  }

  // 5. AUTHENTICATION
  async function checkLogin() {
    const { data, error } = await client.auth.getSession();

    if (error) {
      throw error;
    }

    currentUser = data.session?.user || null;

    if (!currentUser) {
      showMessage("Please login as a rider before booking.", "error");
      bookButton.disabled = true;
      bookButton.textContent = "Login Required";
      return false;
    }

    return true;
  }

  // 6. UPDATE SUMMARY AND FARE
  function updateSummary() {
    const pickup = pickupInput.value.trim();
    const destination = destinationInput.value.trim();

    summaryPickup.textContent = pickup || "Not selected";
    summaryDestination.textContent = destination || "Not selected";

    const vehicle = vehicles[selectedVehicle];

    summaryVehicle.textContent = vehicle.name;
    summaryVehicleIcon.textContent = vehicle.icon;
    summaryVehicleInfo.textContent = vehicle.info;

    estimatedFare = Math.round(
      estimatedDistance * vehicle.rate
    );

    summaryDistance.textContent =
      estimatedDistance.toFixed(1) + " km";

    summaryDuration.textContent =
      estimatedDuration + " min";

    summaryFare.textContent = "₹ " + estimatedFare;
    totalFare.textContent = "₹ " + estimatedFare;

    document.getElementById("bikeFare").textContent =
      "₹ " + Math.round(estimatedDistance * vehicles.bike.rate);

    document.getElementById("autoFare").textContent =
      "₹ " + Math.round(estimatedDistance * vehicles.auto.rate);

    document.getElementById("miniFare").textContent =
      "₹ " + Math.round(estimatedDistance * vehicles.mini.rate);

    document.getElementById("sedanFare").textContent =
      "₹ " + Math.round(estimatedDistance * vehicles.sedan.rate);
  }

  // 7. VEHICLE SELECTION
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

  // 8. LOCATION INPUT
  pickupInput.addEventListener("input", updateSummary);
  destinationInput.addEventListener("input", updateSummary);

  // 9. CURRENT LOCATION
  currentLocationBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showMessage("Location is not supported by this browser.", "error");
      return;
    }

    currentLocationBtn.disabled = true;
    currentLocationBtn.textContent = "…";

    navigator.geolocation.getCurrentPosition(
      position => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        pickupCoordinates = {
          lat: latitude,
          lng: longitude
        };

        // Coordinates are stored as pickup text.
        pickupInput.value =
          latitude.toFixed(5) + ", " + longitude.toFixed(5);

        updateSummary();

        currentLocationBtn.disabled = false;
        currentLocationBtn.textContent = "◎";

        showMessage("Current pickup location detected.");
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

  // 10. RIDE TIME
  document.querySelectorAll('input[name="rideTime"]').forEach(input => {
    input.addEventListener("change", () => {
      document.querySelectorAll(".time-option").forEach(option => {
        option.classList.remove("active");
      });

      input.closest(".time-option").classList.add("active");

      const scheduled = input.value === "schedule";
      scheduleFields.hidden = !scheduled;
    });
  });

  // 11. PAYMENT SELECTION
  document.querySelectorAll('input[name="paymentMethod"]').forEach(input => {
    input.addEventListener("change", () => {
      document.querySelectorAll(".payment-option").forEach(option => {
        option.classList.remove("active");
      });

      input.closest(".payment-option").classList.add("active");
    });
  });

  // 12. DATE VALIDATION
  const today = new Date();
  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  scheduleDate.min = localToday;

  // 13. BOOK RIDE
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
        throw new Error("Please enter pickup and drop locations.");
      }

      if (pickup.toLowerCase() === destination.toLowerCase()) {
        throw new Error("Pickup and drop locations cannot be the same.");
      }

      const rideTime = document.querySelector(
        'input[name="rideTime"]:checked'
      )?.value;

      const paymentMethod = document.querySelector(
        'input[name="paymentMethod"]:checked'
      )?.value;

      if (!rideTime || !paymentMethod) {
        throw new Error("Please select ride time and payment method.");
      }

      let scheduledAt = null;

      if (rideTime === "schedule") {
        if (!scheduleDate.value || !scheduleTime.value) {
          throw new Error("Please select schedule date and time.");
        }

        scheduledAt = new Date(
          `${scheduleDate.value}T${scheduleTime.value}`
        ).toISOString();

        if (new Date(scheduledAt) <= new Date()) {
          throw new Error("Please select a future date and time.");
        }
      }

      // Refresh session before inserting.
      const { data: sessionData, error: sessionError } =
        await client.auth.getSession();

      if (sessionError) throw sessionError;

      const user = sessionData.session?.user;

      if (!user) {
        throw new Error("Your login session expired. Please login again.");
      }

      // 5 km is a temporary estimate until route distance is calculated.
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

      const { data, error } = await client
        .from("bookings")
        .insert(bookingData)
        .select("id, booking_status")
        .single();

      if (error) throw error;

      showMessage(
        "Ride booked successfully! Booking ID: " + data.id
      );

      bookButton.textContent = "Booking Successful ✓";

      // Keep booking ID available for the next page.
      const params = new URLSearchParams({
        booking_id: data.id
      });

      // Redirect to rider tracking page.
      setTimeout(() => {
        window.location.href =
          `../rider-ride-tracking.html?${params.toString()}`;
      }, 1800);

    } catch (error) {
      console.error("BOOKING ERROR:", error);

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

  bookButton.addEventListener("click", bookRide);

  // 14. INITIALIZE
  async function init() {
    try {
      updateSummary();

      const loggedIn = await checkLogin();

      if (!loggedIn) return;

      console.log("CHARDHO GO+ BOOKING READY");
      console.log("RIDER ID:", currentUser.id);

    } catch (error) {
      console.error("BOOKING INITIALIZATION ERROR:", error);
      showMessage(error.message, "error");
    }
  }

  init();

})();
