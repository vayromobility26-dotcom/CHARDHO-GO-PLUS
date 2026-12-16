
/* ==========================================
   CHARDHO GO+ | BOOKING.JS
   Rider Booking Integration
   Supabase + Leaflet + Geoapify
========================================== */

(() => {
  "use strict";

  /* 1. SUPABASE CONFIG */

  const SUPABASE_URL =
    "https://rrasauysnqgkktdctdrb.supabase.co";

  const SUPABASE_ANON_KEY =
    "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

  if (!window.supabase?.createClient) {
    console.error("Supabase library missing.");
    alert("Booking service unavailable. Please refresh.");
    return;
  }

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
  );

  /* 2. ELEMENT HELPERS */

  const $ = (id) => document.getElementById(id);

  const pickupInput = $("pickupLocation");
  const destinationInput = $("destinationLocation");
  const currentLocationBtn = $("useCurrentLocation");
  const bookButton = $("bookRideButton");

  const openMapBtn = $("openDestinationMap");
  const mapModal = $("destinationMapModal");
  const closeMapBtn = $("closeDestinationMap");
  const cancelMapBtn = $("cancelDestinationMap");
  const backdrop = $("closeMapBackdrop");
  const confirmMapBtn = $("confirmDestinationMap");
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

  const requiredElements = [
    pickupInput,
    destinationInput,
    currentLocationBtn,
    bookButton,
    openMapBtn,
    mapModal,
    closeMapBtn,
    cancelMapBtn,
    backdrop,
    confirmMapBtn,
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
  ];

  if (requiredElements.some((element) => !element)) {
    console.error(
      "Booking HTML is missing one or more required elements."
    );
    return;
  }

  /* 3. VEHICLES */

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

  /* 4. STATE */

  let currentUser = null;
  let selectedVehicle = "bike";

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

  /* 5. MESSAGES */

  function showMessage(message, type = "info") {
    let box = $("bookingMessage");

    if (!box) {
      box = document.createElement("div");
      box.id = "bookingMessage";

      Object.assign(box.style, {
        padding: "14px",
        margin: "15px 0",
        borderRadius: "10px",
        fontSize: "13px",
        fontWeight: "700"
      });

      bookButton.parentElement.insertBefore(
        box,
        bookButton
      );
    }

    box.textContent = message;
    box.style.display = "block";

    box.style.color =
      type === "error" ? "#b42318" : "#176b42";

    box.style.background =
      type === "error" ? "#fee4e2" : "#dcfce7";
  }

  /* 6. AUTHENTICATION */

  async function checkLogin() {
    const { data, error } =
      await client.auth.getSession();

    if (error) throw error;

    currentUser = data.session?.user || null;

    if (!currentUser) {
      bookButton.disabled = true;
      bookButton.textContent = "Login Required";

      showMessage(
        "Please login as a rider before booking.",
        "error"
      );

      return false;
    }

    bookButton.disabled = false;

    return true;
  }

  /* 7. ROUTE IDENTITY */

  function currentRouteKey() {
    const pickup =
      pickupInput.value.trim().toLowerCase();

    const destinationKey =
      selectedDestinationCoordinates
        ? (
            "map:" +
            selectedDestinationCoordinates.lat.toFixed(6) +
            "," +
            selectedDestinationCoordinates.lon.toFixed(6)
          )
        : destinationInput.value.trim().toLowerCase();

    return pickup + "|" + destinationKey;
  }

  function clearRoute() {
    routeForLocations = "";
    estimatedDistance = 0;
    estimatedDuration = 0;
    estimatedFare = 0;
  }

  /* 8. ROUTE CALCULATION */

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
      const body = {
        pickup,
        destination
      };

      if (selectedDestinationCoordinates) {
        body.destination_coordinates = {
          lat: selectedDestinationCoordinates.lat,
          lon: selectedDestinationCoordinates.lon
        };
      }

      const { data, error } =
        await client.functions.invoke(
          "calculate-distance",
          { body }
        );

      if (error) {
        console.error("DISTANCE FUNCTION ERROR:", error);
        throw new Error(
          "Unable to calculate road distance. Please try again."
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
          "Invalid road distance received."
        );
      }

      estimatedDistance = distance;
      estimatedDuration = Math.round(duration);

      routeForLocations = requestedKey;

      if (
        selectedDestinationCoordinates &&
        data.destination?.resolved
      ) {
        destinationInput.value =
          data.destination.resolved;
      }

      return true;

    } finally {
      if (requestId === routeRequestId) {
        routeIsLoading = false;
        updateSummary();
      }
    }
  }

  /* 9. AUTOMATIC ROUTE CALCULATION */

  function scheduleRouteCalculation() {
    clearTimeout(routeDebounce);

    ++routeRequestId;
    routeIsLoading = false;

    clearRoute();
    updateSummary();

    const pickup = pickupInput.value.trim();
    const destination = destinationInput.value.trim();

    if (!pickup || !destination) return;

    if (
      !selectedDestinationCoordinates &&
      pickup.toLowerCase() === destination.toLowerCase()
    ) {
      return;
    }

    routeDebounce = setTimeout(async () => {
      try {
        await calculateRoute();
      } catch (error) {
        console.error("ROUTE ERROR:", error);

        showMessage(
          error.message,
          "error"
        );
      }
    }, 1000);
  }

  /* 10. SUMMARY */

  function updateSummary() {
    summaryPickup.textContent =
      pickupInput.value.trim() || "Not selected";

    summaryDestination.textContent =
      destinationInput.value.trim() || "Not selected";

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
          "₹ " +
          Math.round(
            estimatedDistance * vehicles[key].rate
          );
      }
    }
  }

  /* 11. VEHICLE SELECTION */

  document.querySelectorAll(".vehicle-card").forEach((card) => {
    card.addEventListener("click", () => {
      const key = card.dataset.vehicle;

      if (!vehicles[key]) return;

      document.querySelectorAll(".vehicle-card").forEach((item) => {
        item.classList.remove("active");
      });

      card.classList.add("active");

      selectedVehicle = key;

      updateSummary();
    });
  });

  /* 12. LOCATION INPUTS */

  pickupInput.addEventListener(
    "input",
    scheduleRouteCalculation
  );

  destinationInput.addEventListener("input", () => {
    selectedDestinationCoordinates = null;
    scheduleRouteCalculation();
  });

  /* 13. CURRENT LOCATION */

  currentLocationBtn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showMessage(
        "Your browser does not support location.",
        "error"
      );
      return;
    }

    currentLocationBtn.disabled = true;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;

        pickupInput.value =
          latitude.toFixed(6) + ", " +
          longitude.toFixed(6);

        currentLocationBtn.disabled = false;

        scheduleRouteCalculation();

        showMessage(
          "Current pickup location detected successfully."
        );
      },

      (error) => {
        currentLocationBtn.disabled = false;

        console.error("LOCATION ERROR:", error);

        showMessage(
          error.message ||
          "Unable to get your current location.",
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

  /* 14. LEAFLET MAP */

  function updateMapSelection(lat, lon) {
    if (!destinationMap) return;

    lat = Number(lat);
    lon = Number(lon);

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

        updateMapSelection(
          point.lat,
          point.lng
        );
      });

    } else {
      destinationMarker.setLatLng([lat, lon]);
    }

    mapSelectedLocation.textContent =
      `📍 Selected: ${lat.toFixed(6)}, ${lon.toFixed(6)}`;

    confirmMapBtn.disabled = false;
  }

  function initializeDestinationMap() {
    if (destinationMap) return;

    if (!window.L) {
      throw new Error(
        "Leaflet library not loaded."
      );
    }

    const mapElement = $("destinationMap");

    if (!mapElement) {
      throw new Error(
        "Destination map container missing."
      );
    }

    destinationMap = L.map(mapElement, {
      zoomControl: true,
      scrollWheelZoom: true
    }).setView(DEFAULT_MAP_CENTER, 13);

    L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution:
      "Tiles &copy; Esri — Sources: Esri, Maxar, Earthstar Geographics, and the GIS User Community"
  }
).addTo(destinationMap);

    destinationMap.on("click", (event) => {
      updateMapSelection(
        event.latlng.lat,
        event.latlng.lng
      );
    });
  }

  /* 15. OPEN MAP */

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

        updateMapSelection(
          point.lat,
          point.lon
        );

      } else {
        destinationMap.setView(
          DEFAULT_MAP_CENTER,
          13
        );

        pendingMapCoordinates = null;
        confirmMapBtn.disabled = true;

        mapSelectedLocation.textContent =
          "📍 Tap anywhere on the map to select your destination.";
      }

      requestAnimationFrame(() => {
        destinationMap.invalidateSize();
      });

    } catch (error) {
      console.error("MAP ERROR:", error);

      showMessage(
        error.message,
        "error"
      );

      closeDestinationMap();
    }
  }

  function closeDestinationMap() {
    mapModal.hidden = true;
    mapModal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";
  }

  openMapBtn.addEventListener(
    "click",
    openDestinationMap
  );

  closeMapBtn.addEventListener(
    "click",
    closeDestinationMap
  );

  cancelMapBtn.addEventListener(
    "click",
    closeDestinationMap
  );

  backdrop.addEventListener(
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

  /* 16. CONFIRM DESTINATION */

  confirmMapBtn.addEventListener("click", async () => {
    if (!pendingMapCoordinates) {
      showMessage(
        "Please select a location on the map.",
        "error"
      );
      return;
    }

    if (!pickupInput.value.trim()) {
      showMessage(
        "Please enter pickup location first.",
        "error"
      );
      return;
    }

    const point = {
      lat: Number(pendingMapCoordinates.lat),
      lon: Number(pendingMapCoordinates.lon)
    };

    if (
      !Number.isFinite(point.lat) ||
      !Number.isFinite(point.lon) ||
      point.lat < 6 ||
      point.lat > 38 ||
      point.lon < 68 ||
      point.lon > 98
    ) {
      showMessage(
        "Please select a destination within India.",
        "error"
      );
      return;
    }

    selectedDestinationCoordinates = point;

    destinationInput.value =
      `${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}`;

    closeDestinationMap();

    clearTimeout(routeDebounce);

    ++routeRequestId;
    clearRoute();
    updateSummary();

    confirmMapBtn.disabled = true;
    openMapBtn.disabled = true;

    showMessage(
      "Finding destination and calculating road distance..."
    );

    try {
      const ready = await calculateRoute();

      if (!ready) {
        throw new Error(
          "Unable to confirm destination."
        );
      }

      showMessage(
        "Destination selected and route calculated successfully."
      );

    } catch (error) {
      console.error("DESTINATION ERROR:", error);

      showMessage(
        error.message,
        "error"
      );

    } finally {
      confirmMapBtn.disabled = false;
      openMapBtn.disabled = false;
    }
  });

  /* 17. RIDE TIME */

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

  /* 18. PAYMENT */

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

  /* 19. DATE VALIDATION */

  const now = new Date();

  const localToday = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");

  scheduleDate.min = localToday;

  /* 20. BOOK RIDE */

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
          "Pickup and drop cannot be the same."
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

        const ready = await calculateRoute();

        if (
          !ready ||
          routeForLocations !== currentRouteKey() ||
          estimatedDistance <= 0
        ) {
          throw new Error(
            "Unable to confirm route. Please try again."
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
          "Login session expired. Please login again."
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

      if (error) throw error;

      if (!data?.id) {
        throw new Error(
          "Booking ID was not returned."
        );
      }

      showMessage(
        "Ride booked successfully!"
      );

      bookButton.textContent =
        "Booking Successful ✓";

      const params = new URLSearchParams({
        booking_id: data.id
      });

      window.location.href =
        `../rider-ride-tracking.html?${params.toString()}`;

    } catch (error) {
      console.error("BOOKING ERROR:", error);

      showMessage(
        error.message ||
        "Unable to book ride. Please try again.",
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

  /* 21. INITIALIZE */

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
