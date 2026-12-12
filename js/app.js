const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const DEMO_SERVICE_CENTER = { lat: 13.8277, lng: 77.4930 };
const DEMO_SERVICE_RADIUS_KM = 45;
let selectedVehicle = "auto";

function isInDemoServiceArea(point) {
  return distanceInKm(DEMO_SERVICE_CENTER, point) <= DEMO_SERVICE_RADIUS_KM;
}

function setGpsPickup(position) {
  const pickupInput = $("#pickup");
  const pickupError = $("#pickupError");
  if (!position) {
    window.currentGpsPickup = null;
    pickupInput.value = "";
    pickupError.textContent = "";
    pickupInput.setAttribute("aria-invalid", "false");
    refreshBookingEstimate();
    return;
  }

  window.currentGpsPickup = position;
  pickupInput.value = `Current location · ${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`;
  pickupError.textContent = "";
  pickupInput.setAttribute("aria-invalid", "false");
  refreshBookingEstimate();
}

window.setGpsPickup = setGpsPickup;

function initNavigation() {
  const toggle = $("#navToggle");
  const menu = $("#navMenu");
  const setOpen = (open) => {
    menu.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setOpen(!menu.classList.contains("is-open")));
  $$("a", menu).forEach((link) => link.addEventListener("click", () => {
    setOpen(false);
    if (typeof window.setProfileSidebarOpen === "function") window.setProfileSidebarOpen(false);
  }));
  window.addEventListener("scroll", () => {
    $(".site-header").classList.toggle("is-scrolled", window.scrollY > 12);
  }, { passive: true });
}

function initBooking() {
  const form = $("#bookingForm");
  const fareBox = $("#fareSummary");
  const dialog = $("#confirmDialog");
  const destinationInput = $("#drop");
  const serviceStatus = $("#bookingServiceStatus");
  const destinationList = $("#destinationList");

  destinationList.replaceChildren(...DEMO_DESTINATIONS.map((place) => {
    const option = document.createElement("option");
    option.value = place.name;
    return option;
  }));

  $("#vehicleOptions").innerHTML = Object.entries(SAMPLE_PRICING).map(([key, plan]) => `
    <label class="vehicle-option">
      <input type="radio" name="vehicle" value="${key}" ${key === selectedVehicle ? "checked" : ""}>
      <span class="vehicle-card">
        <strong>${plan.label}</strong>
        <small>${plan.seats} seat${plan.seats > 1 ? "s" : ""} · demo estimate</small>
        <span class="vehicle-rate">₹${plan.perKm}/km</span>
      </span>
    </label>`).join("");

  const showError = (id, message) => {
    const field = $(`#${id}`);
    $(`#${id}Error`).textContent = message;
    field.setAttribute("aria-invalid", message ? "true" : "false");
  };

  const readTrip = () => ({
    pickup: window.currentGpsPickup || null,
    destination: findDestination(destinationInput.value)
  });

  const refreshFare = () => {
    const { pickup, destination } = readTrip();
    if (!pickup) {
      fareBox.innerHTML = '<p class="fare-empty">Enable GPS to detect your pickup before estimating a ride.</p>';
      serviceStatus.textContent = "GPS pickup is required. Estimates use straight-line distance, not road routing.";
      return null;
    }
    if (!destination) {
      if (destinationInput.value.trim()) {
        fareBox.innerHTML = '<p class="fare-empty">This destination is outside the currently supported demo service area or has no sample coordinates.</p><p class="fare-note">Choose one of the offline Hindupur suggestions to preview a route.</p>';
        serviceStatus.textContent = "That destination is unavailable in the current Hindupur demo service area.";
      } else {
        fareBox.innerHTML = '<p class="fare-empty">Choose a suggested destination to see a demo estimate.</p>';
        serviceStatus.textContent = "Distance, time and fare are illustrative demo estimates, not road routing.";
      }
      return null;
    }
    if (!isInDemoServiceArea(pickup) || !isInDemoServiceArea(destination)) {
      fareBox.innerHTML = '<p class="fare-empty">This route is outside the currently supported demo service area.</p><p class="fare-note">The offline sample destinations and fare estimates are limited to Hindupur and nearby locations.</p>';
      serviceStatus.textContent = "Route unavailable in the current Hindupur demo service area.";
      return null;
    }

    const straightLineKm = distanceInKm(pickup, destination);
    const travelMinutes = estimateTravelMinutes(selectedVehicle, straightLineKm);
    const fare = estimateFare(selectedVehicle, straightLineKm);
    fareBox.innerHTML = `
      <p class="fare-amount">₹${fare}</p>
      <p>${straightLineKm.toFixed(1)} km straight-line distance · about ${travelMinutes} min</p>
      <p class="fare-note">Demo estimates only. Distance is straight-line, not road distance; travel time and fare are illustrative.</p>`;
    serviceStatus.textContent = "Demo estimate · not a real booking or road-route calculation.";
    return { pickup, destination, straightLineKm, travelMinutes, fare };
  };

  window.refreshBookingEstimate = refreshFare;

  form.addEventListener("input", (event) => {
    if (event.target.name === "vehicle") selectedVehicle = event.target.value;
    if (event.target === destinationInput) showError("drop", "");
    refreshFare();
  });

  $("#refreshPickupLocation").addEventListener("click", () => {
    if (typeof window.requestPickupLocation === "function") window.requestPickupLocation();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const { pickup, destination } = readTrip();
    showError("pickup", pickup ? "" : "Detect your current pickup location with GPS.");
    showError("drop", !destination ? "Choose one of the offline demo destination suggestions." : "");
    const trip = refreshFare();
    if (!trip) return;

    const pickupLabel = `${trip.pickup.lat.toFixed(5)}, ${trip.pickup.lng.toFixed(5)}`;
    const reference = createReference();

    // Save booking to Supabase
    const bookingResult = await saveBookingToSupabase({
      reference,
      pickup: trip.pickup,
      pickupLabel,
      destination: trip.destination,
      destinationName: trip.destination.name,
      vehicleLabel: SAMPLE_PRICING[selectedVehicle].label,
      distanceKm: trip.straightLineKm.toFixed(1),
      estimatedMinutes: trip.travelMinutes,
      fare: trip.fare
    });

    const statusHtml = bookingResult.success
      ? `<p class="status" style="color:var(--leaf); font-weight:700;">Booking confirmed! Reference: <strong>${reference}</strong></p><p class="status" style="font-size:.9rem; color:#6d7690;">Your ride has been saved to your account.</p>`
      : `<p class="status" style="color:var(--alert); font-weight:700;">Booking preview only.</p><p class="status" style="font-size:.9rem; color:#6d7690;">${bookingResult.error}</p>`;

    $("#confirmDetails").innerHTML = `
      <dt>Reference</dt><dd>${reference}</dd>
      <dt>From</dt><dd>GPS pickup (${pickupLabel})</dd>
      <dt>To</dt><dd>${trip.destination.name}</dd>
      <dt>Vehicle</dt><dd>${SAMPLE_PRICING[selectedVehicle].label}</dd>
      <dt>Distance</dt><dd>${trip.straightLineKm.toFixed(1)} km straight-line (demo)</dd>
      <dt>Estimated time</dt><dd>About ${trip.travelMinutes} min (demo)</dd>
      <dt>Estimated fare</dt><dd>₹${trip.fare} (demo)</dd>
      ${statusHtml}`;
    dialog.showModal();
  });

  refreshFare();
}

function initContactForm() {
  const form = $("#contactForm");
  const rules = {
    name: (v) => v.trim().length >= 2 || "Enter your name.",
    phone: (v) => /^[6-9]\d{9}$/.test(v.trim()) || "Enter a 10-digit Indian mobile number.",
    message: (v) => v.trim().length >= 10 || "Write at least 10 characters."
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    let valid = true;
    Object.entries(rules).forEach(([field, check]) => {
      const result = check(form.elements[field].value);
      $(`#${field}Error`, form).textContent = result === true ? "" : result;
      if (result !== true) valid = false;
    });
    if (!valid) return;
    form.reset();
    $("#contactStatus").textContent = "Thanks. Your enquiry is recorded in this preview only and has not been sent anywhere.";
  });
}

function initDialogs() {
  $("#sosButton").addEventListener("click", () => $("#sosDialog").showModal());
  $$("[data-close]").forEach((btn) => btn.addEventListener("click", () => btn.closest("dialog").close()));
}

initNavigation();
initBooking();
initContactForm();
initDialogs();
$("#year").textContent = new Date().getFullYear();
