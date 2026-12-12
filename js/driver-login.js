/* ========================================================================
   Driver Login Tab + OTP (demo) — runs alongside the rider login flow
   ======================================================================== */
(function initDriverLogin() {
  "use strict";

  const tabRiderBtn = document.getElementById("tabRiderBtn");
  const tabDriverBtn = document.getElementById("tabDriverBtn");
  const tabRider = document.getElementById("tabRider");
  const tabDriver = document.getElementById("tabDriver");
  const authHeading = document.getElementById("authHeading");
  const authCardKicker = document.getElementById("authCardKicker");
  const authCardCopy = document.getElementById("authCardCopy");

  if (!tabRiderBtn || !tabDriverBtn) return;

  function showTab(tab) {
    const isRider = tab === "rider";
    tabRiderBtn.classList.toggle("active", isRider);
    tabDriverBtn.classList.toggle("active", !isRider);
    tabRiderBtn.setAttribute("aria-selected", String(isRider));
    tabDriverBtn.setAttribute("aria-selected", String(!isRider));
    tabRider.classList.toggle("active", isRider);
    tabDriver.classList.toggle("active", !isRider);

    if (isRider) {
      authCardKicker.textContent = "WELCOME ABOARD";
      authHeading.innerHTML = "Your next ride<br>is waiting.";
      authCardCopy.textContent = "Enter your email address to continue.";
    } else {
      authCardKicker.textContent = "DRIVER PARTNER";
      authHeading.innerHTML = "Drive with<br>CHARDHO GO+";
      authCardCopy.textContent = "Log in with your mobile number to start accepting rides.";
      const driverMobile = document.getElementById("driverMobile");
      if (driverMobile) driverMobile.focus();
    }
  }

  tabRiderBtn.addEventListener("click", () => showTab("rider"));
  tabDriverBtn.addEventListener("click", () => showTab("driver"));

  // ---------- Driver OTP logic (demo) ----------
  const driverMobile = document.getElementById("driverMobile");
  const driverMobileError = document.getElementById("driverMobileError");
  const driverSend = document.getElementById("driverSend");
  const driverOtpSection = document.getElementById("driverOtpSection");
  const driverSendSection = document.getElementById("driverSendSection");
  const driverOtpInputs = driverOtpSection ? driverOtpSection.querySelectorAll(".otp-inputs input") : [];
  const driverOtpError = document.getElementById("driverOtpError");
  const driverVerify = document.getElementById("driverVerify");
  const driverResend = document.getElementById("driverResend");
  let driverOtpCode = "";

  function setDriverError(id, message) {
    const el = document.getElementById(id);
    if (el) el.textContent = message;
  }

  function clearDriverErrors() {
    setDriverError("driverMobileError", "");
    setDriverError("driverOtpError", "");
    if (driverMobile) driverMobile.removeAttribute("aria-invalid");
  }

  function generateOtp() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function onlyDigits(input) {
    input.value = input.value.replace(/\D/g, "").slice(0, 10);
  }

  if (driverMobile) {
    driverMobile.addEventListener("input", () => {
      onlyDigits(driverMobile);
      setDriverError("driverMobileError", "");
    });
  }

  driverOtpInputs.forEach((input, idx) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 1);
      setDriverError("driverOtpError", "");
      if (input.value && driverOtpInputs[idx + 1]) driverOtpInputs[idx + 1].focus();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !input.value && driverOtpInputs[idx - 1]) {
        driverOtpInputs[idx - 1].focus();
      }
    });
  });

  if (driverSend) {
    driverSend.addEventListener("click", () => {
      clearDriverErrors();
      const mobile = driverMobile.value.trim();
      if (!/^[6-9]\d{9}$/.test(mobile)) {
        setDriverError("driverMobileError", "Enter a valid 10-digit mobile number.");
        driverMobile.focus();
        return;
      }
      driverOtpCode = generateOtp();
      driverSendSection.hidden = true;
      driverOtpSection.hidden = false;
      if (driverOtpInputs[0]) driverOtpInputs[0].focus();
      setDriverError("driverMobileError", "");
      console.log("[CHARDHO Driver Demo OTP]", driverOtpCode, "for", mobile);
      const toast = document.createElement("div");
      toast.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:var(--ink);color:#fff;padding:12px 20px;border-radius:12px;z-index:200;box-shadow:0 8px 28px rgba(0,0,0,.2);font-size:.9rem;";
      toast.textContent = "Demo OTP sent: " + driverOtpCode;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3500);
    });
  }

  if (driverResend) {
    driverResend.addEventListener("click", (e) => {
      e.preventDefault();
      driverOtpCode = generateOtp();
      setDriverError("driverOtpError", "");
      console.log("[CHARDHO Driver Demo OTP]", driverOtpCode, "resend");
      const toast = document.createElement("div");
      toast.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:var(--ink);color:#fff;padding:12px 20px;border-radius:12px;z-index:200;box-shadow:0 8px 28px rgba(0,0,0,.2);font-size:.9rem;";
      toast.textContent = "Demo OTP resent: " + driverOtpCode;
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 3500);
    });
  }

  if (driverVerify) {
    driverVerify.addEventListener("click", () => {
      clearDriverErrors();
      const entered = Array.from(driverOtpInputs).map(i => i.value).join("");
      if (!/^\d{6}$/.test(entered)) {
        setDriverError("driverOtpError", "Enter the 6-digit verification code.");
        if (driverOtpInputs[0]) driverOtpInputs[0].focus();
        return;
      }
      if (entered !== driverOtpCode) {
        setDriverError("driverOtpError", "Incorrect OTP. Try again.");
        return;
      }

      const mobile = driverMobile.value.trim();

      // Store the verified driver session then show profile setup
      sessionStorage.setItem("chardhoDemoSession", JSON.stringify({
        authenticated: true,
        name: "Driver",
        mobile,
        email: "",
        userId: "driver_" + mobile,
        phone: "+91" + mobile,
        role: "driver",
        profileSetupDone: false
      }));

      // Hide OTP section, show driver profile setup
      driverOtpSection.hidden = true;
      document.getElementById("driverProfileSection").hidden = false;
      document.getElementById("driverProfileName").focus();
    });
  }

  // ---------- Driver profile setup (after OTP verify) ----------
  const driverProfileSave = document.getElementById("driverProfileSave");
  const driverProfileName = document.getElementById("driverProfileName");
  const driverProfileEmail = document.getElementById("driverProfileEmail");
  const driverProfileCity = document.getElementById("driverProfileCity");
  const driverProfileVehicle = document.getElementById("driverProfileVehicle");
  const driverProfileVno = document.getElementById("driverProfileVno");

  function setProfileError(id, message) {
    const el = document.getElementById(id);
    if (el) el.textContent = message;
  }
  function clearProfileErrors() {
    setProfileError("driverProfileNameError", "");
    setProfileError("driverProfileEmailError", "");
    setProfileError("driverProfileCityError", "");
    setProfileError("driverProfileVehicleError", "");
    setProfileError("driverProfileVnoError", "");
  }

  if (driverProfileSave) {
    driverProfileSave.addEventListener("click", () => {
      clearProfileErrors();
      const name = driverProfileName.value.trim();
      const email = driverProfileEmail.value.trim();
      const city = driverProfileCity.value.trim();
      const vehicle = driverProfileVehicle.value.trim();
      const vno = driverProfileVno.value.trim();

      let valid = true;
      if (!name) { setProfileError("driverProfileNameError", "Enter your full name."); if (valid) driverProfileName.focus(); valid = false; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setProfileError("driverProfileEmailError", "Enter a valid email address."); if (valid) driverProfileEmail.focus(); valid = false; }
      if (!city) { setProfileError("driverProfileCityError", "Enter your city."); if (valid) driverProfileCity.focus(); valid = false; }
      if (!vehicle) { setProfileError("driverProfileVehicleError", "Enter your vehicle type."); if (valid) driverProfileVehicle.focus(); valid = false; }
      if (!vno) { setProfileError("driverProfileVnoError", "Enter your vehicle registration number."); if (valid) driverProfileVno.focus(); valid = false; }
      if (!valid) return;

      // Save driver profile to localStorage (matches dashboard.js S.get('driver'))
      localStorage.setItem("cg_driver", JSON.stringify({
        name,
        phone: "+91" + driverMobile.value.trim(),
        email,
        city,
        vehicle,
        vno,
        kyc: "Pending",
        docs: {}
      }));

      // Mark profile setup done in session
      const session = JSON.parse(sessionStorage.getItem("chardhoDemoSession") || "null");
      session.name = name;
      session.email = email;
      session.profileSetupDone = true;
      sessionStorage.setItem("chardhoDemoSession", JSON.stringify(session));

      document.documentElement.dataset.demoAuth = "signed-in";
      location.href = "DRIVERS/dashboard/index.html";
    });
  }
})();