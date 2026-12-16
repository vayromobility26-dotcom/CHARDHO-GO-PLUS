
/* ==========================================
   CHARDHO GO+ | BOOKING.JS
   Rider Booking - Supabase Integration
   Geoapify Road Distance + Map Destination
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

  const openDestinationMapBtn = $("openDestinationMap");
  const mapModal = $("destinationMapModal");
  const closeDestinationMapBtn = $("closeDestinationMap");
  const cancelDestinationMapBtn = $("cancelDestinationMap");
  const closeMapBackdrop = $("closeMapBackdrop");
  const confirmDestinationMapBtn = $("confirmDestinationMap");
  const mapSelectedLocation = $("mapSelectedLocation");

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
    openDestinationMapBtn,
    mapModal,
    closeDestinationMapBtn,
    cancelDestinationMapBtn,
    closeMapBackdrop,
    confirmDestinationMapBtn,
    mapSelectedLocation,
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

  // 3. VEHICLES AND FARES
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

  let selectedDestinationCoordinates = null;

  let destinationMap = null;
  let destinationMarker = null;
  let pendingMapCoordinates = null;

  const DEFAULT_MAP_CENTER = [13.8281, 77.4914];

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
    const pickup = pickupInput.value.trim().toLowerCase();

    const destinationKey = selectedDestinationCoordinates
      ? (
          "map:" +
          selectedDestinationCoordinates.lat.toFixed(6) +
          "," +
          selectedDestinationCoordinates.lon.toFixed(6)
        )
      : destinationInput.value.trim().toLowerCase();

    return `${pickup}|${destinationKey}`;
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

  // 9. ACTUAL ROAD DISTANCE
  async function calculateRoute() {
    const pickup = pickupInput.value.trim();
    const destination = destinationInput.value.trim();

    if (!pickup || !destination) {
      throw new Error(
        "Please enter pickup and drop locations."
      );
    }

    if (
      !selectedDestinationCoordinates &&
      pickup.toLowerCase() === destination.toLowerCase()
    ) {
      throw new Error(
        "Pickup and drop locations cannot be the same."
      );
    }

    const requestId = ++routeRequestId;
    const requestedKey = currentRouteKey();

    routeIsLoading = true;
    updateSummary();

    try {
      const requestBody = {
        pickup,
        destination
      };

      if (selectedDestinationCoordinates) {
        requestBody.destination_coordinates = {
          lat: selectedDestinationCoordinates.lat,
          lon: selectedDestinationCoordinates.lon
        };
      }

      const { data, error } = await client.functions.invoke(
        "calculate-distance",
        {
          body: requestBody
        }
      );

      console.log("DISTANCE API RESPONSE:", data);

      if (error) {
        throw new Error(
          await getFunctionErrorMessage(error)
        );
      }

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

      // Save route identity before changing the readable address.
      routeForLocations = requestedKey;

      if (
        selectedDestinationCoordinates &&
        data.destination?.resolved
      ) {
        destinationInput.value = data.destination.resolved;
      }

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
      (
        !selectedDestinationCoordinates &&
        pickup.toLowerCase() === destination.toLowerCase()
      )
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
    }, 1000);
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

    summaryFare.textContent = "₹ " + estimatedFare;
    totalFare.textContent = "₹ " + estimatedFare;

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

      if (!vehicles[vehicleKey]) return;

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

  destinationInput.addEventListener("input", () => {
    selectedDestinationCoordinates = null;
    scheduleRouteCalculation();
  });

  // 14. CURRENT PICKUP LOCATION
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

        showMessage("Current pickup location detected.");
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

  // 15. MAP SELECTION
  function updateMapSelection(latitude, longitude) {
    if (!destinationMap) return;

    const lat = Number(latitude);
    const lon = Number(longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon)
    ) {
      return;
    }

    pendingMapCoordinates = { lat, lon };

    if (!destinationMarker) {
      destinationMarker = L.marker(
        [lat, lon],
        { draggable: true }
      ).addTo(destinationMap);

      destinationMarker.on("dragend", () => {
        const point = destinationMarker.getLatLng();

        updateMapSelection(point.lat, point.lng);
      });

    } else {
      destinationMarker.setLatLng([lat, lon]);
    }

    mapSelectedLocation.textContent =
      `📍 Selected: ${lat.toFixed(6)}, ${lon.toFixed(6)}`;

    confirmDestinationMapBtn.disabled = false;
  }

  // 16. INITIALIZE LEAFLET MAP
  function initializeDestinationMap() {
    if (destinationMap) return;

    if (!window.L) {
      throw new Error(
        "Leaflet map library is not loaded. Please refresh the page."
      );
    }

    const mapElement = $("destinationMap");

    if (!mapElement) {
      throw new Error("Map container not found.");
    }

    destinationMap = L.map(mapElement, {
      zoomControl: true,
      scrollWheelZoom: true
    }).setView(DEFAULT_MAP_CENTER, 13);

    L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
      }
    ).addTo(destinationMap);

    destinationMap.on("click", (event) => {
      updateMapSelection(
        event.latlng.lat,
        event.latlng.lng
      );
    });
  }

  // 17. OPEN MAP
  function openDestinationMap() {
    try {
      mapModal.hidden = false;
      mapModal.setAttribute("aria-hidden", "false");

      document.body.style.overflow = "hidden";

      initializeDestinationMap();

      if (selectedDestinationCoordinates) {
        const point = selectedDestinationCoordinates;

        destinationMap.setView(
          [point.lat, point.lon],
          16
        );

        updateMapSelection(point.lat, point.lon);

      } else {
        destinationMap.setView(
          DEFAULT_MAP_CENTER,
          13
        );

        pendingMapCoordinates = null;
        confirmDestinationMapBtn.disabled = true;

        mapSelectedLocation.textContent =
          "📍 Tap anywhere on the map to select your destination.";
      }

      // Recalculate Leaflet dimensions after modal becomes visible.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (destinationMap && !mapModal.hidden) {
            destinationMap.invalidateSize({
              pan: false,
              animate: false
            });
          }
        });
      });

    } catch (error) {
      console.error("MAP INITIALIZATION ERROR:", error);

      showMessage(
        error.message ||
        "Unable to open destination map.",
        "error"
      );

      closeDestinationMap();
    }
  }

  // 18. CLOSE MAP
  function closeDestinationMap() {
    mapModal.hidden = true;
    mapModal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";
  }

  openDestinationMapBtn.addEventListener(
    "click",
    openDestinationMap
  );

  closeDestinationMapBtn.addEventListener(
    "click",
    closeDestinationMap
  );

  cancelDestinationMapBtn.addEventListener(
    "click",
    closeDestinationMap
  );

  closeMapBackdrop.addEventListener(
    "click",
    closeDestinationMap
  );

  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      !mapModal.hidden
    ) {
      closeDestinationMap();
    }
  });

  // 19. CONFIRM MAP DESTINATION
  confirmDestinationMapBtn.addEventListener(
    "click",
    async () => {
      if (!pendingMapCoordinates) {
        showMessage(
          "Please tap the map to select a destination.",
          "error"
        );
        return;
      }

      const selectedPoint = {
        lat: Number(pendingMapCoordinates.lat),
        lon: Number(pendingMapCoordinates.lon)
      };

      if (
        !Number.isFinite(selectedPoint.lat) ||
        !Number.isFinite(selectedPoint.lon) ||
        selectedPoint.lat < 6 ||
        selectedPoint.lat > 38 ||
        selectedPoint.lon < 68 ||
        selectedPoint.lon > 98
      ) {
        showMessage(
          "Please select a destination within India.",
          "error"
        );
        return;
      }

      if (!pickupInput.value.trim()) {
        showMessage(
          "Please enter your pickup location first.",
          "error"
        );
        return;
      }

      selectedDestinationCoordinates = selectedPoint;

      destinationInput.value =
        `${selectedPoint.lat.toFixed(6)}, ${selectedPoint.lon.toFixed(6)}`;

      closeDestinationMap();

      clearTimeout(routeDebounce);

      ++routeRequestId;
      clearRoute();
      updateSummary();

      confirmDestinationMapBtn.disabled = true;
      openDestinationMapBtn.disabled = true;

      showMessage(
        "Finding destination address and calculating road distance..."
      );

      try {
        const routeReady = await calculateRoute();

        if (!routeReady) {
          throw new Error(
            "Could not confirm destination. Please try again."
          );
        }

        showMessage(
          "Destination selected and road distance calculated successfully."
        );

      } catch (error) {
        console.error("MAP DESTINATION ERROR:", error);

        showMessage(
          error.message ||
          "Unable to calculate route for selected destination.",
          "error"
        );

      } finally {
        confirmDestinationMapBtn.disabled = false;
        openDestinationMapBtn.disabled = false;
      }
    }
  );

  // 20. RIDE TIME
  document.querySelectorAll(
    'input[name="rideTime"]'
  ).forEach((input) => {
    input.addEventListener("change", () => {
      document.querySelectorAll(".time-option").forEach((option) => {
        option.classList.remove("active");
      });

      input.closest(".time-option")?.classList.add("active");

      scheduleFields.hidden =
        input.value !== "schedule";
    });
  });

  // 21. PAYMENT SELECTION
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

  // 22. DATE VALIDATION
  const today = new Date();

  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  scheduleDate.min = localToday;

  // 23. BOOK RIDE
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

      if (
        !selectedDestinationCoordinates &&
        pickup.toLowerCase() === destination.toLowerCase()
      ) {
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
            "Could not confirm the route. Please check locations and try again."
          );
        }
      }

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

      const distanceToSave = Number(
        estimatedDistance.toFixed(2)
      );

      const finalFare = Math.round(
        distanceToSave * vehicles[selectedVehicle].rate
      );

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

      const {
        data,
        error
      } = await client
        .from("bookings")
        .insert(bookingData)
        .select("id, booking_status")
        .single();

      if (error) {
        console.error(
          "SUPABASE BOOKING INSERT ERROR:",
          error
        );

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

  // 24. INITIALIZE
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
