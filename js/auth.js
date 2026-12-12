
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const root = document.documentElement;
  const CONFIG_KEY = "chardhoPendingPasskeyRegistration";

  let supabaseClient = null;
  let activeSupabaseUserId = null;

  // Supabase client
  const getSupabaseClient = () => {
    if (supabaseClient) return supabaseClient;

    const config = window.CHARDHO_SUPABASE_CONFIG;

    if (!config || !config.url || !config.publishableKey) {
      throw new Error("Supabase sign-in is not configured. Check js/supabase-config.js.");
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase client library could not be loaded.");
    }

    supabaseClient = window.supabase.createClient(
      config.url,
      config.publishableKey,
      {
        auth: {
          experimental: { passkey: true },
          flowType: "implicit",
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true
        }
      }
    );

    return supabaseClient;
  };

  window.getChardhoSupabaseClient = getSupabaseClient;
  window.chardhoClient = window.getChardhoSupabaseClient();

  // Helpers
  const describeAuthError = (error) => {
    const message = error && typeof error.message === "string"
      ? error.message
      : "";

    if (/network|fetch|connection|offline/i.test(message)) {
      return "Could not reach the authentication service. Check your internet connection.";
    }

    return message || "Authentication could not be completed. Please try again.";
  };

  const isValidEmail = (value) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());

  const normalizeMobile = (value) =>
    String(value || "").replace(/\D/g, "");

  const setFieldError = (inputId, message) => {
    const input = document.getElementById(inputId);
    const error = document.getElementById(`${inputId}Error`);

    if (input) {
      input.setAttribute("aria-invalid", message ? "true" : "false");
    }

    if (error) error.textContent = message;
  };

  const clearFieldErrors = () => {
    document.querySelectorAll(".auth-error").forEach((el) => {
      el.textContent = "";
    });

    document.querySelectorAll("input[aria-invalid='true']").forEach((el) => {
      el.removeAttribute("aria-invalid");
    });
  };

  const setLoading = (buttonId, loading) => {
    const btn = document.getElementById(buttonId);
    if (!btn) return;

    btn.disabled = loading;

    if (loading) {
      btn.setAttribute("aria-busy", "true");
    } else {
      btn.removeAttribute("aria-busy");
    }
  };

  const emit = (name, detail) => {
    window.dispatchEvent(
      new CustomEvent(name, { detail, bubbles: false })
    );
  };

  // CUSTOMER PROFILE
  // Uses existing customer_profiles table only.
  const persistCustomerProfile = async (authUser, requestedProfile = {}) => {
    const client = getSupabaseClient();
    const metadata = authUser.user_metadata || {};

    const { data: existingProfile, error: readError } = await client
      .from("customer_profiles")
      .select("id,fullname,mobile_number")
      .eq("id", authUser.id)
      .maybeSingle();

    if (readError) throw readError;

    const email = authUser.email || "";

    const name =
      requestedProfile.name ||
      metadata.full_name ||
      metadata.name ||
      existingProfile?.fullname ||
      (email ? email.split("@")[0] : "Rider");

    const mobileNumber = requestedProfile.mobile
      ? normalizeMobile(requestedProfile.mobile)
      : existingProfile?.mobile_number || "";

    const { error: saveError } = await client
      .from("customer_profiles")
      .upsert(
        {
          id: authUser.id,
          fullname: name,
          mobile_number: mobileNumber || null
        },
        { onConflict: "id" }
      );

    if (saveError) throw saveError;

    return {
      id: authUser.id,
      name,
      email,
      mobile: mobileNumbewindow.getChardhoSupabaseClient = getSupabaseClient;r,
      mobileVerified: false,
      avatarUrl: metadata.avatar_url || metadata.picture || null,
      authProvider: authUser.app_metadata?.provider || "email",
      authenticated: true
    };
  };

  // Update app profile display
  const updateAppProfile = (profile) => {
    window.currentSupabaseProfile = profile;

    const name = profile.name || "Rider";
    const contact = profile.mobile
      ? `+91 ${profile.mobile}`
      : (profile.email || "Account");

    const navProfile = $("#navProfile");
    const profileAvatar = $("#profileAvatar");
    const profileName = $("#profileName");
    const profileMenuName = $("#profileMenuName");
    const profileMenuMobile = $("#profileMenuMobile");

    if (navProfile) navProfile.hidden = false;

    if (profileAvatar) {
      profileAvatar.textContent =
        name.trim().charAt(0).toUpperCase() || "R";
    }

    if (profileName) profileName.textContent = name;
    if (profileMenuName) profileMenuName.textContent = name;
    if (profileMenuMobile) profileMenuMobile.textContent = contact;

    if (typeof window.updateDemoProfile === "function") {
      window.updateDemoProfile(profile);
    }
  };

  // Clear signed-in state
  const clearSignedInState = () => {
    activeSupabaseUserId = null;
    window.currentSupabaseProfile = null;

    sessionStorage.removeItem("chardhoDemoSession");
    sessionStorage.removeItem(CONFIG_KEY);

    if (typeof window.setProfileSidebarOpen === "function") {
      window.setProfileSidebarOpen(false);
    }

    if (typeof window.resetGpsLocation === "function") {
      window.resetGpsLocation();
    }

    const navProfile = $("#navProfile");
    const profileButton = $("#profileButton");
    const profileMenu = $("#profileMenu");

    if (navProfile) navProfile.hidden = true;

    if (profileButton) {
      profileButton.setAttribute("aria-expanded", "false");
    }

    if (profileMenu) profileMenu.hidden = true;

    root.dataset.demoAuth = "signed-out";
    window.scrollTo(0, 0);
  };

  // Restore signed-in user
  const handleSignedIn = async (session) => {
    const authUser = session && session.user;

    if (!authUser || !authUser.id) return;

    if (
      activeSupabaseUserId === authUser.id &&
      root.dataset.demoAuth === "signed-in"
    ) {
      return;
    }

    try {
      const profile = await persistCustomerProfile(authUser);

      const { data } = await getSupabaseClient().auth.getSession();

      if (!data.session || data.session.user.id !== authUser.id) {
        return;
      }

      activeSupabaseUserId = authUser.id;

      sessionStorage.removeItem("chardhoDemoSession");
      updateAppProfile(profile);

      const gpsScreen = $("#gpsPermissionScreen");

      if (gpsScreen) {
        gpsScreen.hidden = true;
        gpsScreen.setAttribute("aria-hidden", "true");
      }

      root.dataset.demoAuth = "signed-in";

      const { data: passkeys } = await getSupabaseClient()
        .auth.passkey.list()
        .catch(() => ({ data: [] }));

      const hasPasskey =
        Array.isArray(passkeys) && passkeys.length > 0;

      if (!hasPasskey) {
        emit("chardho:needs-passkey-registration", { profile });
      } else {
        emit("chardho:signed-in", { profile });
      }

    } catch (error) {
      emit("chardho:auth-error", {
        message: describeAuthError(error)
      });
    }
  };

  const handleSignedOut = () => {
    if (activeSupabaseUserId) clearSignedInState();
    emit("chardho:signed-out");
  };

  // CUSTOMER REGISTRATION
  window.chardhoRegister = async ({
    fullName,
    mobile,
    email,
    password
  }) => {
    clearFieldErrors();

    if (!isValidEmail(email)) {
      throw new Error("Enter a valid email address.");
    }

    if (!/^[6-9]\d{9}$/.test(normalizeMobile(mobile))) {
      throw new Error("Enter a valid 10-digit Indian mobile number.");
    }

    if (!password || password.length < 6) {
      throw new Error("Password must be at least 6 characters.");
    }

    const client = getSupabaseClient();

    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          phone: `+91${normalizeMobile(mobile)}`
        }
      }
    });

    if (error) throw error;

    sessionStorage.setItem(CONFIG_KEY, "true");

    return {
      needsEmailConfirmation: true,
      user: data.user && data.user.id
        ? { id: data.user.id, email: data.user.email }
        : null
    };
  };

  // Resend confirmation email
  window.chardhoResendConfirmation = async (email) => {
    clearFieldErrors();

    if (!isValidEmail(email)) {
      throw new Error("Enter a valid email address.");
    }

    const client = getSupabaseClient();

    const { error } = await client.auth.resend({
      type: "signup",
      email
    });

    if (error) throw error;
  };

  // Passkey login (kept for compatibility with original login UI)
  window.chardhoSignInWithMobileAndPasskey = async (mobile) => {
    clearFieldErrors();

    const mobileDigits = normalizeMobile(mobile);

    if (!/^[6-9]\d{9}$/.test(mobileDigits)) {
      throw new Error("Enter a valid 10-digit Indian mobile number.");
    }

    const client = getSupabaseClient();

    const { data, error } = await client.auth.signInWithPasskey();

    if (error) throw error;

    const session = data && data.session;
    const authUser = session && session.user;

    if (!authUser || !authUser.id) {
      throw new Error("Biometric verification did not produce a valid session.");
    }

    const profile = await persistCustomerProfile(authUser, {
      mobile: mobileDigits
    });

    const { data: sessionCheck } = await client.auth.getSession();

    if (
      !sessionCheck.session ||
      sessionCheck.session.user.id !== authUser.id
    ) {
      throw new Error("Authentication session could not be established.");
    }

    if (profile.mobile !== mobileDigits) {
      await client.auth.signOut();
      clearSignedInState();

      throw new Error(
        "This biometric is not registered to the mobile number you entered."
      );
    }

    activeSupabaseUserId = authUser.id;

    sessionStorage.removeItem("chardhoDemoSession");
    sessionStorage.removeItem(CONFIG_KEY);

    updateAppProfile(profile);
    root.dataset.demoAuth = "signed-in";

    const gpsScreen = $("#gpsPermissionScreen");

    if (gpsScreen) {
      gpsScreen.hidden = true;
      gpsScreen.setAttribute("aria-hidden", "true");
    }

    emit("chardho:signed-in", { profile });

    return profile;
  };

  // EMAIL + PASSWORD LOGIN
  window.chardhoSignInWithEmailPassword = async (email, password) => {
    clearFieldErrors();

    if (!isValidEmail(email)) {
      throw new Error("Enter a valid email address.");
    }

    if (!password) {
      throw new Error("Enter your password.");
    }

    const client = getSupabaseClient();

    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const session = data && data.session;

    if (!session || !session.user) {
      throw new Error("Could not establish a session.");
    }

    await handleSignedIn(session);
  };

  // Forgot password
  window.chardhoSendPasswordReset = async (email) => {
    clearFieldErrors();

    if (!isValidEmail(email)) {
      throw new Error("Enter a valid email address.");
    }

    const client = getSupabaseClient();

    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${window.location.pathname}`
    });

    if (error) throw error;
  };

  // Register passkey
  window.chardhoRegisterPasskey = async (friendlyName) => {
    const client = getSupabaseClient();

    const { data, error } = await client.auth.passkey.registerPasskey({
      userAgent: navigator.userAgent,
      friendlyName: friendlyName || "This device"
    });

    if (error) throw error;

    sessionStorage.removeItem(CONFIG_KEY);

    emit("chardho:signed-in", {
      profile: window.currentSupabaseProfile
    });

    return data;
  };

  // Passkey management
  window.chardhoListPasskeys = async () => {
    const client = getSupabaseClient();

    const { data, error } = await client.auth.passkey.list();

    if (error) throw error;

    return Array.isArray(data) ? data : [];
  };

  window.chardhoRenamePasskey = async (passkeyId, friendlyName) => {
    const client = getSupabaseClient();

    const { error } = await client.auth.passkey.update({
      passkeyId,
      friendlyName
    });

    if (error) throw error;
  };

  window.chardhoRevokePasskey = async (passkeyId) => {
    const client = getSupabaseClient();

    const { error } = await client.auth.passkey.delete({
      passkeyId
    });

    if (error) throw error;
  };

  // Logout
  window.chardhoLogout = async () => {
    try {
      const client = getSupabaseClient();

      const { error } = await client.auth.signOut();

      if (error) {
        window.alert(
          `Could not log out securely: ${describeAuthError(error)}`
        );
      }

    } catch (error) {
      window.alert(
        `Could not log out securely: ${describeAuthError(error)}`
      );
    }

    clearSignedInState();
  };

  // Update authenticated profile name
  window.updateAuthenticatedProfile = async ({ name }) => {
    const client = getSupabaseClient();

    if (!activeSupabaseUserId) {
      throw new Error(
        "Your session is no longer active. Sign in again to update your profile."
      );
    }

    const { data, error } = await client.auth.getUser();

    if (error) throw error;

    if (!data.user || data.user.id !== activeSupabaseUserId) {
      throw new Error(
        "Your session is no longer active. Sign in again to update your profile."
      );
    }

    const metadata = {
      ...(data.user.user_metadata || {}),
      full_name: name,
      name
    };

    const { data: updatedData, error: updateError } =
      await client.auth.updateUser({ data: metadata });

    if (updateError) throw updateError;

    const profile = await persistCustomerProfile(
      updatedData.user || {
        ...data.user,
        user_metadata: metadata
      }
    );

    window.currentSupabaseProfile = profile;
    updateAppProfile(profile);

    return profile;
  };

  // Initialize authentication
  const initAuth = () => {
    if (
      !window.CHARDHO_SUPABASE_CONFIG ||
      !window.CHARDHO_SUPABASE_CONFIG.url
    ) {
      return;
    }

    if (
      !window.supabase ||
      typeof window.supabase.createClient !== "function"
    ) {
      return;
    }

    try {
      supabaseClient = getSupabaseClient();
    } catch (error) {
      emit("chardho:auth-error", {
        message: describeAuthError(error)
      });
      return;
    }

    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        handleSignedIn(session);
      } else if (event === "SIGNED_OUT") {
        handleSignedOut();
      }
    });

    supabaseClient.auth.getSession()
      .then(({ data, error }) => {
        if (error) {
          emit("chardho:auth-error", {
            message: describeAuthError(error)
          });
          return;
        }

        if (data.session) {
          handleSignedIn(data.session);
        } else {
          root.dataset.demoAuth = "signed-out";
          emit("chardho:signed-out");
        }
      })
      .catch((error) => {
        emit("chardho:auth-error", {
          message: describeAuthError(error)
        });
      });
  };

  // Navbar / profile menu
  const profileButton = $("#profileButton");
  const profileMenu = $("#profileMenu");

  if (profileButton && profileMenu) {
    profileButton.addEventListener("click", () => {
      const isOpen =
        profileButton.getAttribute("aria-expanded") === "true";

      profileButton.setAttribute("aria-expanded", String(!isOpen));
      profileMenu.hidden = isOpen;
    });
  }

  document.addEventListener("click", (event) => {
    const navProfile = $("#navProfile");

    if (profileButton && navProfile && !navProfile.contains(event.target)) {
      profileButton.setAttribute("aria-expanded", "false");

      if (profileMenu) profileMenu.hidden = true;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (profileButton) {
        profileButton.setAttribute("aria-expanded", "false");
      }

      if (profileMenu) profileMenu.hidden = true;
    }
  });

  // Logout buttons
  const logoutButtons = [
    $("#logoutButton"),
    $("#sidebarLogoutButton")
  ];

  logoutButtons.forEach((btn) => {
    if (btn) {
      btn.addEventListener("click", () => {
        window.chardhoLogout();
      });
    }
  });

  // Footer year
  const authYear = $("#authYear");

  if (authYear) {
    authYear.textContent = new Date().getFullYear();
  }

  // Start auth restoration
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAuth);
  } else {
    initAuth();
  }

})();
