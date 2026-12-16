(function () {
  const root = document.documentElement;
  const screen = document.getElementById("gpsPermissionScreen");
  const status = document.getElementById("gpsPermissionStatus");
  const preview = document.getElementById("gpsPickupPreview");
  const pickupLabel = document.getElementById("gpsPickupLabel");
  const addressNote = document.getElementById("gpsAddressNote");
  const requestButton = document.getElementById("requestGpsButton");
  const continueButton = document.getElementById("continueToHomepage");
  let pendingPickup = null;
  let requestInProgress = false;

  const coordinatesLabel = (position) => `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`;

  function setStatus(message, state) {
    status.textContent = message;
    status.dataset.state = state || "info";
  }

  function showPermissionScreen() {
    root.dataset.demoAuth = "location-required";
    if (typeof window.setProfileSidebarOpen === "function") window.setProfileSidebarOpen(false);
    screen.hidden = false;
    screen.setAttribute("aria-hidden", "false");
    continueButton.hidden = !pendingPickup;
    requestButton.disabled = requestInProgress;
  }

  function clearPickup() {
    pendingPickup = null;
    window.currentGpsPickup = null;
    preview.hidden = true;
    addressNote.hidden = true;
    continueButton.hidden = true;
    requestButton.textContent = "Enable my location";
    if (typeof window.setGpsPickup === "function") window.setGpsPickup(null);
    const sidebarLocation = document.getElementById("sidebarLocation");
    if (sidebarLocation) sidebarLocation.textContent = "Waiting for location";
  }

  function describeGeolocationError(error) {
    if (error.code === error.PERMISSION_DENIED) {
      return "Location permission was denied. Allow location access in your browser settings, then retry.";
    }
    if (error.code === error.POSITION_UNAVAILABLE) {
      return "Your current location is unavailable. Check your device location settings and try again.";
    }
    if (error.code === error.TIMEOUT) {
      return "GPS took too long to respond. Move to an area with a clearer signal and retry.";
    }
    return "Could not detect your location. Please retry.";
  }

  function requestLocation() {
    if (requestInProgress) return;
    showPermissionScreen();
    clearPickup();

    if (!navigator.geolocation) {
      setStatus("This browser does not support GPS location. Use a modern browser with location access enabled.", "error");
      return;
    }

    requestInProgress = true;
    requestButton.disabled = true;
    setStatus("Requesting GPS permission and detecting your current position…", "info");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        requestInProgress = false;
        requestButton.disabled = false;
        const { latitude, longitude } = position.coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
            latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
          setStatus("The browser returned invalid GPS coordinates. Please retry.", "error");
          return;
        }

        pendingPickup = { lat: latitude, lng: longitude };
        window.currentGpsPickup = pendingPickup;
        localStorage.setItem("chardhoSavedGpsPickup", JSON.stringify(pendingPickup));
        pickupLabel.textContent = `GPS coordinates: ${coordinatesLabel(pendingPickup)}`;
        preview.hidden = false;
        addressNote.hidden = false;
        continueButton.hidden = false;
        requestButton.textContent = "Refresh my location";
        setStatus("Pickup location detected. Continue to the booking page when ready.", "success");
        if (typeof window.setGpsPickup === "function") window.setGpsPickup(pendingPickup);
        const sidebarLocation = document.getElementById("sidebarLocation");
        if (sidebarLocation) sidebarLocation.textContent = `GPS: ${coordinatesLabel(pendingPickup)}`;
      },
      (error) => {
        requestInProgress = false;
        requestButton.disabled = false;
        setStatus(describeGeolocationError(error), "error");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  requestButton.addEventListener("click", requestLocation);
  document.getElementById("changeLocationButton").addEventListener("click", requestLocation);

  continueButton.addEventListener("click", () => {
    if (!pendingPickup) {
      setStatus("Detect your pickup location before continuing.", "error");
      return;
    }
    screen.hidden = true;
    screen.setAttribute("aria-hidden", "true");
    root.dataset.demoAuth = "signed-in";
    if (typeof window.setProfileSidebarOpen === "function") window.setProfileSidebarOpen(true);
    if (typeof window.refreshBookingEstimate === "function") window.refreshBookingEstimate();
  });

  window.beginGpsSetup = function () {
  // Check whether a GPS location was saved earlier
  let savedPickup = null;

  try {
    savedPickup = JSON.parse(
      localStorage.getItem("chardhoSavedGpsPickup") || "null"
    );
  } catch (e) {
    savedPickup = null;
  }

  // If saved coordinates are valid, skip the GPS setup screen
  if (
    savedPickup &&
    Number.isFinite(savedPickup.lat) &&
    Number.isFinite(savedPickup.lng) &&
    savedPickup.lat >= -90 &&
    savedPickup.lat <= 90 &&
    savedPickup.lng >= -180 &&
    savedPickup.lng <= 180
  ) {
    pendingPickup = savedPickup;
    window.currentGpsPickup = savedPickup;

    if (typeof window.setGpsPickup === "function") {
      window.setGpsPickup(savedPickup);
    }

    screen.hidden = true;
    screen.setAttribute("aria-hidden", "true");
    root.dataset.demoAuth = "signed-in";

    const sidebarLocation = document.getElementById("sidebarLocation");
    if (sidebarLocation) {
      sidebarLocation.textContent =
        `GPS: ${coordinatesLabel(savedPickup)}`;
    }

    if (typeof window.setProfileSidebarOpen === "function") {
      window.setProfileSidebarOpen(true);
    }

    if (typeof window.refreshBookingEstimate === "function") {
      window.refreshBookingEstimate();
    }

    return;
  }

  // No saved location: show the GPS setup screen
  pendingPickup = null;
  clearPickup();
  requestButton.textContent = "Enable my location";
  setStatus("Allow location access in your browser to continue.", "info");
  showPermissionScreen();
};

  window.resetGpsLocation = function () {
    clearPickup();
    screen.hidden = true;
    screen.setAttribute("aria-hidden", "true");
  };

  window.requestPickupLocation = requestLocation;
  window.currentGpsPickup = null;
})();
