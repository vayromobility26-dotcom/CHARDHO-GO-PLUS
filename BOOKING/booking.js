
/* ==========================================
   CHARDHO GO+ | BOOKING.JS
   Rider Booking - Supabase Integration
   Geoapify Road Distance + Dynamic Fare
========================================== */

(() => {
  "use strict";

  // 1. SUPABASE CONNECTION
  const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";
  const SUPABASE_ANON_KEY =
    "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

  if (!window.supabase?.createClient) {
    console.error("Supabase JS library is not loaded.");
    alert("Unable to connect to booking service. Please refresh.");
    return;
  }

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

  // 2. ELEMENTS
  const $ = (id) => document.getElementById(id);

  const pickupInput = $("pickupLocation");
  const destinationInput = $("destinationLocation");
  const currentLocationBtn = $("useCurrentLocation");
  const bookButton = $("bookRideButton");

  const summaryPickup = $("summaryPickup");
  const summaryDestination = $("summaryDestination");
  const summaryVehicle = $("summaryVehicle");
  const summaryVehicleIcon = $("summaryVehicleIcon");
  const summaryVehicleInfo = $("summaryVehicleInfo");
  const summaryDistance = $("summaryDistance");
  const summaryDuration = $("summaryDuration");
  const summaryFare = $("summaryFare");
  const totalFare = $("totalFare");

  const scheduleFields = $("scheduleFields");
  const scheduleDate = $("scheduleDate");
  const scheduleTime = $("scheduleTime");

  const requiredElements = {
    pickupInput,
    destinationInput,
    currentLocationBtn,
    bookButton,
    summaryPickup,
    summaryDestination,
    summaryVehicle,
    summaryVehicleIcon,
    summaryVehicleInfo,
    summaryDistance,
    summaryDuration,
    summaryFare,
    totalFare,
    scheduleFields,
    scheduleDate,
    scheduleTime
  };

  for (const [name, element] of Object.entries(requiredElements)) {
    if (!element) {
      console.error("Booking page missing element:", name);
      return;
    }
  }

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
    let box = $("bookingMessage");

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

    if (error) throw error;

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

    bookButton.disabled = false;
    return true;
  }

  // 7. ROUTE HELPERS
  function currentRouteKey() {
    return (
      `${pickupInput.value.trim().toLowerCase()}|` +
      `${destinationInput.value.trim().toLowerCase()}`
    );
  }

  function clearRoute() {
    routeForLocations = "";
    estimatedDistance = 0;
    estimatedDuration = 0;
    estimatedFare = 0;
  }

  // 8. EDGE FUNCTION ERROR READER
  async function getFunctionErrorMessage(error) {
    if (error?.context) {
      try {
        const responseData = await error.context.json();

        console.error(
          "DISTANCE FUNCTION RESPONSE:",
          responseData
        );

        if (responseData?.error) {
          return responseData.error;
        }
      } catch (readError) {
        console.error(
          "Could not read function error response:",
          readError
        );
      }
    }

    console.error("DISTANCE FUNCTION ERROR:", error);

    return error?.message ||
      "Unable to calculate road distance.";
  }

  // 9. CALCULATE ACTUAL ROAD DISTANCE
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
            pickup,
            destination
          }
        }
      );
      console.log("DISTANCE API RESPONSE:", data);

      if (error) {
        throw new Error(
          await getFunctionErrorMessage(error)
        );
      }

      // Ignore outdated route responses
      if (
        requestId !== routeRequestId ||
        requestedKey !== currentRouteKey()
      ) {
        return false;
      }

      if (!data || data.success !== true) {
        throw new Error(
          data?.error ||
          "Unable to calculate actual road distance."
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

  // 10. AUTOMATIC ROUTE CALCULATION
  function scheduleRouteCalculation() {
    clearTimeout(routeDebounce);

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
        console.error("ROUTE CALCULATION ERROR:", error);

        showMessage(
          error.message ||
          "Unable to calculate route distance.",
          "error"
        );
      }
    }, 1200);
  }

  // 11. UPDATE SUMMARY AND FARE
  function updateSummary() {
    const pickup = pickupInput.value.trim();
    const destination = destinationInput.value.trim();

    summaryPickup.textContent = pickup || "Not selected";
    summaryDestination.textContent =
      destination || "Not selected";

    const vehicle = vehicles[selectedVehicle];

    summaryVehicle.textContent = vehicle.name;
    summaryVehicleIcon.textContent = vehicle.icon;
    summaryVehicleInfo.textContent = vehicle.info;

    const fareElements = {
      bike: $("bikeFare"),
      auto: $("autoFare"),
      mini: $("miniFare"),
      sedan: $("sedanFare")
    };

    if (routeIsLoading) {
      summaryDistance.textContent = "Calculating...";
      summaryDuration.textContent = "—";
      summaryFare.textContent = "Calculating...";
      totalFare.textContent = "Calculating...";

      Object.values(fareElements).forEach((element) => {
        if (element) element.textContent = "…";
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

      Object.values(fareElements).forEach((element) => {
        if (element) element.textContent = "—";
      });

      return;
    }

    estimatedFare = Math.round(
      estimatedDistance * vehicle.rate
    );

    summaryDistance.textContent =
      estimatedDistance.toFixed(2) + " km";

    summaryDuration.textContent =
      estimatedDuration + " min";

    summaryFare.textContent =
      "₹ " + estimatedFare;

    totalFare.textContent =
      "₹ " + estimatedFare;

    for (const [key, element] of Object.entries(fareElements)) {
      if (element) {
        element.textContent =
          "₹ " + Math.round(
            estimatedDistance * vehicles[key].rate
          );
      }
    }
  }

  // 12. VEHICLE SELECTION
  document.querySelectorAll(".vehicle-card").forEach((card) => {
    card.addEventListener("click", () => {
      const vehicleKey = card.dataset.vehicle;

      if (!vehicles[vehicleKey]) {
        console.warn("Unknown vehicle:", vehicleKey);
        return;
      }

      document.querySelectorAll(".vehicle-card").forEach((item) => {
        item.classList.remove("active");
      });

      card.classList.add("active");
      selectedVehicle = vehicleKey;

      updateSummary();
    });
  });

  // 13. LOCATION INPUT
  pickupInput.addEventListener(
    "input",
    scheduleRouteCalculation
  );

  destinationInput.addEventListener(
    "input",
    scheduleRouteCalculation
  );

  // 14. CURRENT LOCATION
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
      (position) => {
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

      (error) => {
        currentLocationBtn.disabled = false;
        currentLocationBtn.textContent = "◎";

        showMessage(
          error.message ||
          "Unable to get your location.",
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

  // 15. RIDE TIME
  document.querySelectorAll(
    'input[name="rideTime"]'
  ).forEach((input) => {
    input.addEventListener("change", () => {
      document.querySelectorAll(".time-option").forEach((option) => {
        option.classList.remove("active");
      });

      input.closest(".time-option")?.classList.add("active");

      const scheduled = input.value === "schedule";
      scheduleFields.hidden = !scheduled;
    });
  });

  // 16. PAYMENT SELECTION
  document.querySelectorAll(
    'input[name="paymentMethod"]'
  ).forEach((input) => {
    input.addEventListener("change", () => {
      document.querySelectorAll(".payment-option").forEach((option) => {
        option.classList.remove("active");
      });

      input.closest(".payment-option")?.classList.add("active");
    });
  });

  // 17. DATE VALIDATION
  const today = new Date();

  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  scheduleDate.min = localToday;

  // 18. BOOK RIDE
  async function bookRide() {
    if (bookingInProgress) return;

    bookingInProgress = true;
    bookButton.disabled = true;
    bookButton.textContent = "Booking...";

    try {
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

        const scheduledDateTime = new Date(
          `${scheduleDate.value}T${scheduleTime.value}`
        );

        if (
          Number.isNaN(scheduledDateTime.getTime()) ||
          scheduledDateTime <= new Date()
        ) {
          throw new Error(
            "Please select a future date and time."
          );
        }

        scheduledAt = scheduledDateTime.toISOString();
      }

      // Make sure route is current and valid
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
          routeForLocations !== currentRouteKey() ||
          estimatedDistance <= 0
        ) {
          throw new Error(
            "Could not confirm the route. Please check the locations and try again."
          );
        }
      }

      // Refresh authenticated user session
      const {
        data: sessionData,
        error: sessionError
      } = await client.auth.getSession();

      if (sessionError) throw sessionError;

      const user = sessionData.session?.user;

      if (!user) {
        throw new Error(
          "Your login session expired. Please login again."
        );
      }

      currentUser = user;

      // Final fare calculation
      const distanceToSave = Number(
        estimatedDistance.toFixed(2)
      );

      const finalFare = Math.round(
        distanceToSave * vehicles[selectedVehicle].rate
      );

      // Booking data
      const bookingData = {
        customer_id: user.id,
        pickup_location: pickup,
        drop_location: destination,
        vehicle_type: selectedVehicle,
        distance_km: distanceToSave,
        estimated_fare: finalFare,
        ride_time: rideTime,
        scheduled_at: scheduledAt,
        payment_method: paymentMethod
      };

      console.log("BOOKING DATA:", bookingData);

      // Save booking in Supabase
      const {
        data,
        error
      } = await client
        .from("bookings")
        .insert(bookingData)
        .select("id, booking_status")
        .single();

      if (error) {
        console.error("SUPABASE BOOKING INSERT ERROR:", error);
        throw error;
      }

      if (!data?.id) {
        throw new Error(
          "Booking was saved but no booking ID was returned."
        );
      }

      showMessage(
        "Ride booked successfully! Booking ID: " + data.id
      );

      bookButton.textContent = "Booking Successful ✓";

      const params = new URLSearchParams({
        booking_id: data.id
      });

      setTimeout(() => {
        window.location.href =
          `../rider-ride-tracking.html?${params.toString()}`;
      }, 1800);

    } catch (error) {
      console.error("BOOKING ERROR:", error);

      showMessage(
        error.message ||
        "Unable to book your ride. Please try again.",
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

  // 19. INITIALIZE
  async function init() {
    try {
      updateSummary();

      const loggedIn = await checkLogin();

      if (!loggedIn) return;

      console.log("CHARDHO GO+ BOOKING READY");
      console.log("RIDER ID:", currentUser.id);

    } catch (error) {
      console.error(
        "BOOKING INITIALIZATION ERROR:",
        error
      );

      showMessage(
        error.message ||
        "Unable to initialize booking.",
        "error"
      );
    }
  }

  init();

})();
