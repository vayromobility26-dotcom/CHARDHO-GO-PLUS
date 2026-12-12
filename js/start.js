(function () {
  "use strict";

  // Runs only after login: shows the GPS screen and sets up the profile.
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // Check for Supabase session first, then fall back to demo session
  let user = null;
  let isSupabaseUser = false;

  if (window.currentSupabaseProfile && window.currentSupabaseProfile.authenticated) {
    user = window.currentSupabaseProfile;
    isSupabaseUser = true;
  } else {
    try {
      const saved = JSON.parse(sessionStorage.getItem("chardhoDemoSession") || "null");
      if (saved && saved.authenticated === true) user = saved;
    } catch (e) {}
  }

  if (!user) return; // not logged in: the login page stays visible

  // Used by profile-sidebar.js when saving the edit-profile form
  window.saveDemoProfile = function (u) {
    try { sessionStorage.setItem("chardhoDemoSession", JSON.stringify(u)); } catch (e) {}
  };

  // Show the profile button in the navbar and fill in the profile details
  const navProfile = document.getElementById("navProfile");
  if (navProfile) navProfile.hidden = false;
  if (typeof window.updateDemoProfile === "function") window.updateDemoProfile(user);

  // Profile dropdown open/close
  const profileButton = document.getElementById("profileButton");
  const profileMenu = document.getElementById("profileMenu");
  if (profileButton && profileMenu) {
    profileButton.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = profileMenu.hidden;
      profileMenu.hidden = !open;
      profileButton.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", () => {
      profileMenu.hidden = true;
      profileButton.setAttribute("aria-expanded", "false");
    });
  }

  // Log out: use Supabase logout if available, otherwise clear demo session
  const logoutButton = document.getElementById("logoutButton");
  if (logoutButton) logoutButton.addEventListener("click", () => {
    if (isSupabaseUser && typeof window.chardhoLogout === "function") {
      window.chardhoLogout();
    } else {
      try { sessionStorage.removeItem("chardhoDemoSession"); } catch (e) {}
      location.reload();
    }
  });

  // Show the GPS permission screen
  if (typeof window.beginGpsSetup === "function") window.beginGpsSetup();
})();