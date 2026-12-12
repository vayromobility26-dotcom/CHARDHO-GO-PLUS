
(() => {
  "use strict";

  // ================================================
  // CHARDHO GO+ | PROFILE SIDEBAR
  // COMPLETE JAVASCRIPT
  // ================================================

  const $ = (selector) => document.querySelector(selector);

  const root = document.documentElement;
  const sidebar = $("#profileSidebar");
  const toggle = $("#sidebarToggle");
  const backdrop = $("#profileSidebarBackdrop");

  const featureDialog = $("#profileFeatureDialog");
  const featureTitle = $("#profileFeatureTitle");
  const featureContent = $("#profileFeatureContent");

  const settingsDialog = $("#profileSettingsDialog");
  const editDialog = $("#profileEditDialog");

  // ================================================
  // SIDEBAR OPEN / CLOSE
  // ================================================

  const setSidebarOpen = (open) => {
    if (!sidebar || !toggle || !backdrop) return;

    const focusWasInSidebar =
      sidebar.contains(document.activeElement);

    root.classList.toggle("profile-sidebar-open", open);

    sidebar.setAttribute("aria-hidden", String(!open));
    sidebar.inert = !open;

    toggle.setAttribute("aria-expanded", String(open));

    toggle.setAttribute(
      "aria-label",
      open ? "Close rider menu" : "Open rider menu"
    );

    backdrop.setAttribute("aria-hidden", String(!open));

    if (!open && focusWasInSidebar) {
      toggle.focus();
    }
  };

  // ================================================
  // PROFILE INFORMATION
  // ================================================

  const updateSidebarProfile = (user) => {
    if (!user) return;

    const name =
      (user.name || "Rider").trim() || "Rider";

    const contact = user.mobile
      ? `+91 ${user.mobile}`
      : (user.email || "Google account");

    if ($("#sidebarAvatar")) {
      $("#sidebarAvatar").textContent =
        name.charAt(0).toUpperCase();
    }

    if ($("#sidebarName")) {
      $("#sidebarName").textContent = name;
    }

    if ($("#sidebarMobile")) {
      $("#sidebarMobile").textContent = contact;
    }

    if ($("#profileEditName")) {
      $("#profileEditName").value = user.name || "";
    }

    if ($("#profileEditEmail")) {
      $("#profileEditEmail").value = user.email || "";

      $("#profileEditEmail").readOnly =
        Boolean(user.authProvider);
    }

    if ($("#profileEditMobile")) {
      $("#profileEditMobile").value = user.mobile
        ? `+91 ${user.mobile}`
        : "Not provided";

      if ($("#profileEditMobile").nextElementSibling) {
        $("#profileEditMobile").nextElementSibling.textContent =
          user.authProvider
            ? "Mobile number is managed by your account."
            : "Mobile number cannot be changed in this demo.";
      }
    }

    if ($(".profile-dialog-intro")) {
      $(".profile-dialog-intro").textContent =
        user.authProvider
          ? "Update your name in your CHARDHO GO+ profile."
          : "Update your demo rider details.";
    }

    if ($("#profileAvatar")) {
      $("#profileAvatar").textContent =
        name.charAt(0).toUpperCase();
    }

    if ($("#profileName")) {
      $("#profileName").textContent = name;
    }

    if ($("#profileMenuName")) {
      $("#profileMenuName").textContent = name;
    }

    if ($("#profileMenuMobile")) {
      $("#profileMenuMobile").textContent = contact;
    }

    const pickup = window.currentGpsPickup;

    if ($("#sidebarLocation")) {
      $("#sidebarLocation").textContent = pickup
        ? `GPS: ${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`
        : "Waiting for location";
    }
  };

  // ================================================
  // FEATURE DIALOG
  // ================================================

  const openFeature = (title, content) => {
    if (!featureDialog || !featureTitle || !featureContent) {
      console.error("Profile feature dialog elements missing.");
      return;
    }

    featureTitle.textContent = title;
    featureContent.replaceChildren(content);

    if (!featureDialog.open) {
      featureDialog.showModal();
    }
  };

  // ================================================
  // COMMON HELPERS
  // ================================================

  const addText = (
    parent,
    tag,
    value,
    className = ""
  ) => {
    const element = document.createElement(tag);

    element.textContent =
      value === null || value === undefined
        ? ""
        : String(value);

    if (className) {
      element.className = className;
    }

    parent.appendChild(element);

    return element;
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return "Date unavailable";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const formatVehicle = (vehicle) => {
    const names = {
      bike: "Bike",
      auto: "Auto",
      mini: "Mini Cab",
      sedan: "Sedan",
      car: "Car"
    };

    const key = String(vehicle || "").toLowerCase();

    return names[key] || vehicle || "Vehicle";
  };

  // ================================================
  // SUPABASE CLIENT
  // ================================================

  const getRiderSupabase = () => {

    // Reuse existing client if already created.
    if (window.chardhoRiderClient) {
      return window.chardhoRiderClient;
    }

    const config =
      window.CHARDHO_SUPABASE_CONFIG ||
      window.CHARDO_SUPABASE_CONFIG;

    if (!config || !config.url) {
      throw new Error(
        "Supabase URL configuration not found."
      );
    }

    const key =
      config.publishableKey ||
      config.anonKey ||
      config.key;

    if (!key) {
      throw new Error(
        "Supabase publishable key not found."
      );
    }

    if (!window.supabase) {
      throw new Error(
        "Supabase JavaScript library not loaded."
      );
    }

    window.chardhoRiderClient =
      window.supabase.createClient(
        config.url,
        key
      );

    return window.chardhoRiderClient;
  };

  // ================================================
  // MY RIDES + RIDE HISTORY
  // ================================================

  const loadRides = async (history = false) => {

    const content = document.createElement("div");

    addText(
      content,
      "p",
      "Loading your bookings...",
      "ride-loading"
    );

    openFeature(
      history ? "Ride History" : "My Rides",
      content
    );

    try {

      const client = getRiderSupabase();

      // Get logged-in rider.
      const {
        data: authData,
        error: authError
      } = await client.auth.getUser();

      if (authError) throw authError;

      const user = authData?.user;

      if (!user) {
        throw new Error(
          "Please sign in again to view your rides."
        );
      }

      console.log(
        "CHARDHO MY RIDES - LOGIN ID:",
        user.id
      );

      // Fetch bookings for this logged-in rider.
      // Do not filter status inside the Supabase query.
      const {
        data: bookings,
        error: bookingError
      } = await client
        .from("bookings")
        .select("*")
        .eq("customer_id", user.id)
        .order("created_at", {
          ascending: false
        });

      if (bookingError) {
        console.error(
          "MY RIDES DATABASE ERROR:",
          bookingError
        );

        throw bookingError;
      }

      const allRides = bookings || [];

      console.log(
        "CHARDHO ALL RIDES:",
        allRides
      );

      // Active ride statuses.
      const activeStatuses = [
        "pending",
        "accepted",
        "ongoing"
      ];

      // Ride history statuses.
      const historyStatuses = [
        "completed",
        "cancelled",
        "rejected"
      ];

      // Filter in JavaScript.
      const rides = allRides.filter((ride) => {

        const status = String(
          ride.booking_status || ""
        )
          .trim()
          .toLowerCase();

        if (history) {
          return historyStatuses.includes(status);
        }

        return activeStatuses.includes(status);
      });

      console.log(
        history
          ? "CHARDHO RIDE HISTORY:"
          : "CHARDHO ACTIVE RIDES:",
        rides
      );

      content.replaceChildren();

      // No matching bookings.
      if (rides.length === 0) {

        addText(
          content,
          "p",
          history
            ? "No completed, cancelled or rejected rides found."
            : "You don't have any active rides yet."
        );

        // Show diagnostic details instead of hiding errors.
        addText(
          content,
          "small",
          "Logged-in rider ID: " + user.id
        );

        addText(
          content,
          "small",
          "Bookings returned from database: " +
          allRides.length
        );

        const link = document.createElement("a");

        link.className = "btn";
        link.href = "#book";
        link.textContent = "Book a ride";

        link.addEventListener("click", () => {
          featureDialog.close();
          setSidebarOpen(false);
        });

        content.appendChild(link);

        return;
      }

      // Display each booking.
      rides.forEach((ride) => {

        const card = document.createElement("article");

        card.className = "ride-history-card";

        const status = String(
          ride.booking_status || "pending"
        )
          .trim()
          .toUpperCase();

        addText(
          card,
          "h3",
          `${ride.pickup_location || "Pickup"} → ${ride.drop_location || "Destination"}`
        );

        addText(
          card,
          "p",
          "Status: " + status
        );

        addText(
          card,
          "p",
          "Vehicle: " +
          formatVehicle(ride.vehicle_type)
        );

        addText(
          card,
          "p",
          "Distance: " +
          (ride.distance_km ?? "N/A") +
          " km"
        );

        const fare = Number(ride.estimated_fare);

        addText(
          card,
          "p",
          "Fare: ₹" +
          (
            Number.isFinite(fare)
              ? fare.toFixed(2)
              : "N/A"
          )
        );

        addText(
          card,
          "p",
          "Payment: " +
          (ride.payment_method || "N/A")
        );

        addText(
          card,
          "p",
          "Booked: " +
          formatDate(ride.created_at)
        );

        if (
          ride.ride_time === "schedule" &&
          ride.scheduled_at
        ) {
          addText(
            card,
            "p",
            "Scheduled: " +
            formatDate(ride.scheduled_at)
          );
        }

        // Track ongoing ride.
        if (
          !history &&
          status === "ONGOING"
        ) {

          const trackButton =
            document.createElement("button");

          trackButton.type = "button";
          trackButton.className = "btn";
          trackButton.textContent = "Track My Ride";

          trackButton.addEventListener("click", () => {

            window.location.href =
              "rider-ongoing-ride.html?booking_id=" +
              encodeURIComponent(ride.id);

          });

          card.appendChild(trackButton);
        }

        // Show booking ID for reference.
        addText(
          card,
          "small",
          "Booking ID: " + ride.id
        );

        content.appendChild(card);

      });

    } catch (error) {

      console.error(
        "CHARDHO MY RIDES FAILED:",
        error
      );

      content.replaceChildren();

      addText(
        content,
        "p",
        "Unable to load your rides: " +
        (error.message || "Unknown error")
      );

      const retry = document.createElement("button");

      retry.type = "button";
      retry.className = "btn";
      retry.textContent = "Try Again";

      retry.addEventListener("click", () => {
        loadRides(history);
      });

      content.appendChild(retry);
    }
  };

  // ================================================
  // SIDEBAR EVENTS
  // ================================================

  toggle.addEventListener("click", () => {

    setSidebarOpen(
      toggle.getAttribute("aria-expanded") !== "true"
    );

  });

  backdrop.addEventListener("click", () => {

    setSidebarOpen(false);
    toggle.focus();

  });

  document.addEventListener("keydown", (event) => {

    if (
      event.key === "Escape" &&
      root.classList.contains("profile-sidebar-open")
    ) {
      setSidebarOpen(false);
      toggle.focus();
    }

  });

  document
    .querySelectorAll("[data-sidebar-close]")
    .forEach((link) => {

      link.addEventListener("click", () => {
        setSidebarOpen(false);
      });

    });

  // ================================================
  // PROFILE ACTION BUTTONS
  // ================================================

  document
    .querySelectorAll("[data-profile-action]")
    .forEach((button) => {

      button.addEventListener("click", () => {

        const action = button.dataset.profileAction;

        if (action === "rides") {
          loadRides(false);
        }

        if (action === "history") {
          loadRides(true);
        }

        if (
          action === "refresh-location" &&
          typeof window.requestPickupLocation === "function"
        ) {
          window.requestPickupLocation();
        }

        if (action === "settings") {

          $("#reduceMotionToggle").checked =
            root.dataset.motion === "reduced";

          $("#motionStatus").textContent = "";

          settingsDialog.showModal();
        }

      });

    });

  // ================================================
  // EDIT PROFILE
  // ================================================

  $("#editProfileButton").addEventListener("click", () => {
    editDialog.showModal();
  });

  $("#sidebarLogoutButton").addEventListener("click", () => {
    $("#logoutButton").click();
  });

  const editForm = $("#profileEditForm");
  const editName = $("#profileEditName");
  const editEmail = $("#profileEditEmail");

  const showEditError = (id, message) => {

    $(`#${id}Error`).textContent = message;

    $(`#${id}`).setAttribute(
      "aria-invalid",
      message ? "true" : "false"
    );

  };

  editForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const name = editName.value.trim();
    const email = editEmail.value.trim();

    let valid = true;

    showEditError(
      "profileEditName",
      name.length >= 2
        ? ""
        : "Enter your name (at least 2 characters)."
    );

    if (name.length < 2) {
      valid = false;
    }

    const emailValid =
      !email ||
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    showEditError(
      "profileEditEmail",
      emailValid
        ? ""
        : "Enter a valid email address, or leave this blank."
    );

    if (!emailValid) {
      valid = false;
    }

    if (!valid) return;

    let user;

    try {

      user =
        window.currentSupabaseProfile ||
        JSON.parse(
          sessionStorage.getItem(
            "chardhoDemoSession"
          ) || "null"
        );

      if (!user || user.authenticated !== true) {

        showEditError(
          "profileEditName",
          "Your session has ended. Sign in again to edit your profile."
        );

        return;
      }

      if (user.authProvider) {

        await window.updateAuthenticatedProfile({
          name
        });

        editDialog.close();

        return;
      }

      user = {
        ...user,
        name,
        email
      };

      if (typeof window.saveDemoProfile === "function") {
        window.saveDemoProfile(user);
      }

      sessionStorage.setItem(
        "chardhoDemoSession",
        JSON.stringify(user)
      );

    } catch (error) {

      showEditError(
        "profileEditName",
        error.message ||
        "Your browser couldn't save these changes."
      );

      return;
    }

    if (
      typeof window.updateDemoProfile === "function"
    ) {
      window.updateDemoProfile(user);
    }

    updateSidebarProfile(user);

    editDialog.close();

  });

  // ================================================
  // SETTINGS
  // ================================================

  $("#reduceMotionToggle").addEventListener(
    "change",
    (event) => {

      const reduced = event.target.checked;

      root.dataset.motion =
        reduced ? "reduced" : "full";

      try {

        sessionStorage.setItem(
          "chardhoReduceMotion",
          String(reduced)
        );

        $("#motionStatus").textContent = "";

      } catch (error) {

        $("#motionStatus").textContent =
          "Motion preference applies now but couldn't be saved for this tab.";

      }

    }
  );

  // ================================================
  // DIALOG CLOSE BUTTONS
  // ================================================

  $("#profileFeatureDialog [data-close]")
    .addEventListener("click", () => {

      featureDialog.close();

    });

  $("#profileSettingsDialog [data-close]")
    .addEventListener("click", () => {

      settingsDialog.close();

    });

  $("#profileEditDialog [data-close]")
    .addEventListener("click", () => {

      editDialog.close();

    });

  // ================================================
  // LOAD SAVED SETTINGS
  // ================================================

  try {

    if (
      sessionStorage.getItem("chardhoReduceMotion") === "true"
    ) {

      root.dataset.motion = "reduced";

      $("#reduceMotionToggle").checked = true;

    }

  } catch (error) {

    $("#motionStatus").textContent =
      "Motion preference storage is unavailable in this browser.";

  }

  // ================================================
  // SECTION REVEAL
  // ================================================

  const revealTargets = document.querySelectorAll(
    "main > section, .footer-grid"
  );

  if ("IntersectionObserver" in window) {

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {

        entries.forEach((entry) => {

          if (entry.isIntersecting) {

            entry.target.classList.add("is-visible");

            observer.unobserve(entry.target);

          }

        });

      },
      {
        threshold: 0.08
      }
    );

    revealTargets.forEach((target) => {

      target.classList.add("section-reveal");

      revealObserver.observe(target);

    });

  }

  // ================================================
  // GLOBAL FUNCTIONS
  // ================================================

  window.setProfileSidebarOpen = setSidebarOpen;

  window.updateDemoProfile = updateSidebarProfile;

  window.loadRiderBookings = loadRides;

  // ================================================
  // INITIAL SIDEBAR STATE
  // ================================================

  if (root.dataset.demoAuth === "signed-in") {
    setSidebarOpen(true);
  }

})();
