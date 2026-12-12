(function () {
  "use strict";

  // ============================================================================
  // CHARDHO GO+ — Customer Login UI orchestration
  //
  // Wires the new authentication forms (mobile + passkey, email + password,
  // registration, forgot password, passkey management) to the Supabase-backed
  // auth API in js/auth.js. Owns all DOM mode switching and user-facing
  // messages. Never performs authentication itself.
  // ============================================================================

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const MODES = ["authModeLogin", "authModeForgot", "authModeRegister", "authModePasskeys"];
  const tabRider = $("#tabRider");

  let currentMode = "authModeLogin";

  /* ------------------------------------------------------------------ */
  // Mode switching
  /* ------------------------------------------------------------------ */
  const showMode = (id) => {
    if (!MODES.includes(id)) return;
    MODES.forEach((mode) => {
      const el = document.getElementById(mode);
      if (el) el.hidden = mode !== id;
    });
    currentMode = id;
    clearAllErrors();
  };

  const showError = (id, message) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message;
  };

  const clearAllErrors = () => {
    document.querySelectorAll(".auth-error").forEach((el) => { el.textContent = ""; });
    document.querySelectorAll("input[aria-invalid='true']").forEach((el) => { el.removeAttribute("aria-invalid"); });
    const resetMsg = $("#resetMessage");
    if (resetMsg) { resetMsg.textContent = ""; resetMsg.hidden = true; }
  };

  const setButtonBusy = (buttonId, busy) => {
    const btn = document.getElementById(buttonId);
    if (!btn) return;
    btn.disabled = busy;
    btn.setAttribute("aria-busy", busy ? "true" : "false");
  };

  /* ------------------------------------------------------------------ */
  // Mobile number formatting (digits only)
  /* ------------------------------------------------------------------ */
  const setupMobileInput = (inputId) => {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 10);
      showError(`${inputId}Error`, "");
    });
  };
  setupMobileInput("loginMobile");
  setupMobileInput("regMobile");

  /* ------------------------------------------------------------------ */
  // Password visibility toggle
  /* ------------------------------------------------------------------ */
  const setupPasswordToggle = (toggleId, inputId) => {
    const toggle = document.getElementById(toggleId);
    const input = document.getElementById(inputId);
    if (!toggle || !input) return;
    toggle.addEventListener("click", () => {
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      toggle.setAttribute("aria-pressed", String(!showing));
      toggle.textContent = showing ? "&#128065;" : "&#128066;";
    });
  };
  setupPasswordToggle("toggleLoginPassword", "loginPassword");
  setupPasswordToggle("toggleRegPassword", "regPassword");

  /* ------------------------------------------------------------------ */
  // Redirect to the customer dashboard / home after successful sign-in
  /* ------------------------------------------------------------------ */
  const goToDashboard = () => {
    rootDatasetSignedIn();
    window.location.hash = "home";
    window.scrollTo(0, 0);
    if (typeof window.beginGpsSetup === "function") {
      window.beginGpsSetup();
    }
  };

  const rootDatasetSignedIn = () => {
    document.documentElement.dataset.demoAuth = "signed-in";
  };

  /* ------------------------------------------------------------------ */
  // Primary login: Mobile number + Passkey (biometrics)
  /* ------------------------------------------------------------------ */
  const mobilePasskeyForm = $("#mobilePasskeyForm");
  if (mobilePasskeyForm) {
    mobilePasskeyForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearAllErrors();
      setButtonBusy("btnVerifyBiometrics", true);
      try {
        const mobile = document.getElementById("loginMobile").value.trim();
        await window.chardhoSignInWithMobileAndPasskey(mobile);
        goToDashboard();
      } catch (error) {
        showError("loginMobileError", error.message || "Biometric verification failed. Try again.");
        document.getElementById("loginMobile").focus();
      } finally {
        setButtonBusy("btnVerifyBiometrics", false);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  // Backup login: Email + Password
  /* ------------------------------------------------------------------ */
  const emailPasswordForm = $("#emailPasswordForm");
  if (emailPasswordForm) {
    emailPasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearAllErrors();
      setButtonBusy("btnLoginEmailPassword", true);
      try {
        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;
        await window.chardhoSignInWithEmailPassword(email, password);
        goToDashboard();
      } catch (error) {
        const msg = error.message || "Email / password login failed.";
        if (/invalid email|not confirmed|email not confirmed/i.test(msg)) {
          showError("loginEmailError", msg);
          document.getElementById("loginEmail").focus();
        } else if (/wrong password|invalid password|incorrect password/i.test(msg)) {
          showError("loginPasswordError", "Incorrect email or password. Try again or use Forgot Password.");
          document.getElementById("loginPassword").focus();
        } else {
          showError("loginEmailError", msg);
          document.getElementById("loginEmail").focus();
        }
      } finally {
        setButtonBusy("btnLoginEmailPassword", false);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  // Registration
  /* ------------------------------------------------------------------ */
  const registerForm = $("#registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearAllErrors();
      setButtonBusy("btnCreateAccount", true);
      try {
        const fullName = document.getElementById("regFullName").value.trim();
        const mobile = document.getElementById("regMobile").value.trim();
        const email = document.getElementById("regEmail").value.trim();
        const password = document.getElementById("regPassword").value;
        const confirmPassword = document.getElementById("regConfirmPassword").value;
        const terms = document.getElementById("regTerms").checked;

        if (!terms) {
          showError("regTermsError", "You must accept the Terms and Conditions.");
          document.getElementById("regTerms").focus();
          return;
        }
        if (password !== confirmPassword) {
          showError("regConfirmError", "Passwords do not match.");
          document.getElementById("regConfirmPassword").focus();
          return;
        }

        await window.chardhoRegister({ fullName, mobile, email, password });

        // A confirmation email has been sent. The email must be verified before
        // the passkey can be registered.
        document.getElementById("regVerifyEmail").textContent = email;
        showMode("authModeRegister");
        document.getElementById("registerForm").hidden = true;
        document.getElementById("regVerifyStep").hidden = false;
      } catch (error) {
        const field = /mobile/i.test(error.message) ? "regMobileError" :
                      /email/i.test(error.message) ? "regEmailError" :
                      /password/i.test(error.message) ? "regPasswordError" : null;
        if (field) showError(field, error.message);
        else showError("regNameError", error.message || "Could not create account. Try again.");
      } finally {
        setButtonBusy("btnCreateAccount", false);
      }
    });
  }

  const resendConfirmationBtn = $("#btnResendConfirmation");
  if (resendConfirmationBtn) {
    resendConfirmationBtn.addEventListener("click", async () => {
      clearAllErrors();
      setButtonBusy("btnResendConfirmation", true);
      try {
        const email = document.getElementById("regVerifyEmail").textContent.trim() ||
                      document.getElementById("regEmail").value.trim();
        await window.chardhoResendConfirmation(email);
        const msg = $("#resetMessage");
        if (msg) { msg.textContent = "A new confirmation link has been sent."; msg.hidden = false; }
      } catch (error) {
        showError("regNameError", error.message || "Could not resend confirmation link.");
      } finally {
        setButtonBusy("btnResendConfirmation", false);
      }
    });
  }

  const linkBackToRegister = $("#linkBackToRegister");
  if (linkBackToRegister) {
    linkBackToRegister.addEventListener("click", (event) => {
      event.preventDefault();
      showMode("authModeRegister");
      document.getElementById("registerForm").hidden = false;
      document.getElementById("regVerifyStep").hidden = true;
      document.getElementById("regPasskeyStep").hidden = true;
    });
  }

  const linkSkipPasskey = $("#linkSkipPasskey");
  if (linkSkipPasskey) {
    linkSkipPasskey.addEventListener("click", (event) => {
      event.preventDefault();
      // User has a verified email/password account but no passkey yet.
      // Allow them to proceed; they can add a passkey later from settings.
      goToDashboard();
    });
  }

  const btnRegisterPasskey = $("#btnRegisterPasskey");
  if (btnRegisterPasskey) {
    btnRegisterPasskey.addEventListener("click", async () => {
      clearAllErrors();
      setButtonBusy("btnRegisterPasskey", true);
      try {
        await window.chardhoRegisterPasskey("This device");
        goToDashboard();
      } catch (error) {
        showError("regNameError", error.message || "Could not register your passkey. Try again.");
      } finally {
        setButtonBusy("btnRegisterPasskey", false);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  // Forgot password
  /* ------------------------------------------------------------------ */
  const forgotPasswordForm = $("#forgotPasswordForm");
  if (forgotPasswordForm) {
    forgotPasswordForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearAllErrors();
      setButtonBusy("btnSendReset", true);
      try {
        const email = document.getElementById("forgotEmail").value.trim();
        await window.chardhoSendPasswordReset(email);
        const msg = $("#resetMessage");
        if (msg) {
          msg.textContent = "If an account exists for that email, a password reset link has been sent.";
          msg.hidden = false;
        }
        document.getElementById("forgotPasswordForm").reset();
      } catch (error) {
        // Generic message: never reveal whether the email is registered.
        showError("forgotEmailError", "Could not send a reset link. Please try again later.");
      } finally {
        setButtonBusy("btnSendReset", false);
      }
    });
  }

  const linkForgotPassword = $("#linkForgotPassword");
  if (linkForgotPassword) {
    linkForgotPassword.addEventListener("click", (event) => {
      event.preventDefault();
      showMode("authModeForgot");
    });
  }

  const linkBackToLogin = $("#linkBackToLogin");
  if (linkBackToLogin) {
    linkBackToLogin.addEventListener("click", (event) => {
      event.preventDefault();
      showMode("authModeLogin");
    });
  }

  /* ------------------------------------------------------------------ */
  // Register / back links
  /* ------------------------------------------------------------------ */
  const linkCreateAccount = $("#linkCreateAccount");
  if (linkCreateAccount) {
    linkCreateAccount.addEventListener("click", (event) => {
      event.preventDefault();
      showMode("authModeRegister");
      document.getElementById("registerForm").hidden = false;
      document.getElementById("regVerifyStep").hidden = true;
      document.getElementById("regPasskeyStep").hidden = true;
    });
  }

  const linkBackToProfile = $("#linkBackToProfile");
  if (linkBackToProfile) {
    linkBackToProfile.addEventListener("click", (event) => {
      event.preventDefault();
      showMode("authModeLogin");
    });
  }

  /* ------------------------------------------------------------------ */
  // Passkey management (opened from profile settings)
  /* ------------------------------------------------------------------ */
  const renderPasskeys = async () => {
    const list = $("#passkeysList");
    if (!list) return;
    try {
      const passkeys = await window.chardhoListPasskeys();
      list.innerHTML = "";
      if (!passkeys || passkeys.length === 0) {
        list.innerHTML = "<p style='color:#6d7690;'>No passkeys registered.</p>";
        return;
      }
      passkeys.forEach((pk) => {
        const item = document.createElement("div");
        item.style.padding = "0.75rem 1rem";
        item.style.border = "1px solid #dfe4ed";
        item.style.borderRadius = "11px";
        item.style.marginBottom = "0.6rem";
        item.style.background = "#fff";
        item.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:between;">
            <div>
              <div style="font-weight:700;color:#0f1b3d;">${escapeHtml(pk.friendly_name || "Unnamed device")}</div>
              <div style="font-size:.78rem;color:#6d7690;">Registered ${formatDate(pk.created_at)} ${pk.last_used_at ? `· last used ${formatDate(pk.last_used_at)}` : ""}</div>
            </div>
            <button class="btn-revoke-passkey" data-id="${escapeHtml(pk.id)}" style="background:#b12c3d;color:#fff;border:none;border-radius:8px;padding:.35rem .8rem;font-size:.8rem;cursor:pointer;">Revoke</button>
          </div>`;
        list.appendChild(item);
      });
      list.querySelectorAll(".btn-revoke-passkey").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-id");
          if (!confirm("Revoke this passkey? You will not be able to sign in with this device again until you register a new passkey.")) return;
          try {
            await window.chardhoRevokePasskey(id);
            renderPasskeys();
          } catch (error) {
            alert("Could not revoke passkey: " + (error.message || "try again"));
          }
        });
      });
    } catch (error) {
      list.innerHTML = `<p style="color:#b12c3d;">Unable to load passkeys: ${error.message}</p>`;
    }
  };

  /* ------------------------------------------------------------------ */
  // Global auth events from js/auth.js
  /* ------------------------------------------------------------------ */
  window.addEventListener("chardho:signed-in", (event) => {
    const profile = event && event.detail ? event.detail.profile : null;
    if (profile) {
      const navProfile = $("#navProfile");
      if (navProfile) navProfile.hidden = false;
    }
    goToDashboard();
  });

  window.addEventListener("chardho:needs-passkey-registration", (event) => {
    // Only auto-prompt during registration/first sign-in context.
    if (currentMode === "authModeRegister" || currentMode === "authModeLogin") {
      showMode("authModeRegister");
      document.getElementById("registerForm").hidden = true;
      document.getElementById("regVerifyStep").hidden = true;
      document.getElementById("regPasskeyStep").hidden = false;
    }
  });

  window.addEventListener("chardho:signed-out", () => {
    showMode("authModeLogin");
    document.documentElement.dataset.demoAuth = "signed-out";
    if (typeof window.setProfileSidebarOpen === "function") window.setProfileSidebarOpen(false);
  });

  window.addEventListener("chardho:auth-error", (event) => {
    const message = event && event.detail ? event.detail.message : "Authentication error.";
    alert(message);
  });

  /* ------------------------------------------------------------------ */
  // Bootstrap
  /* ------------------------------------------------------------------ */
  const root = document.documentElement;
  const escapeHtml = (text) => {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  };
  const formatDate = (iso) => {
    if (!iso) return "";
    try { return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); } catch (e) { return iso; }
  };

  // Start on sign-in mode.
  showMode("authModeLogin");

  // If a passkey management page was opened directly (from profile), render it.
  if (document.getElementById("authModePasskeys") && !document.getElementById("authModePasskeys").hidden) {
    renderPasskeys();
  }

  const year = $("#authYear");
  if (year) year.textContent = new Date().getFullYear();
})();


