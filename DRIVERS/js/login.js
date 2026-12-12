
const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

const client = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", () => {
  const form = $("loginForm");
  const errorBox = $("err");
  const loginBtn = $("loginBtn");
  const forgotBtn = $("forgotPassword");

  function showMessage(message, success = false) {
    errorBox.textContent = message;
    errorBox.style.color = success ? "green" : "red";
  }

  async function ensureDriverProfile(user) {
    const { data: existing, error: fetchError } = await client
      .from("driver_profiles")
      .select("id, approval_status")
      .eq("id", user.id)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (existing) return existing;

    const metadata = user.user_metadata || {};

    const profile = {
      id: user.id,
      full_name: metadata.full_name,
      email: user.email,
      mobile_number: metadata.mobile_number || null,
      city: metadata.city || "Hindupur",
      vehicle_type: metadata.vehicle_type || null,
      vehicle_registration: metadata.vehicle_registration || null,
      vehicle_model: metadata.vehicle_model || null,
      approval_status: "pending"
    };

    if (
      !profile.full_name ||
      !profile.vehicle_type ||
      !profile.vehicle_registration ||
      !profile.vehicle_model
    ) {
      throw new Error("Driver registration details are incomplete.");
    }

    const { data, error } = await client
      .from("driver_profiles")
      .insert(profile)
      .select("id, approval_status")
      .single();

    if (error) throw error;

    return data;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("");

    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;

    loginBtn.disabled = true;
    loginBtn.textContent = "Logging in...";

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        if (error.message.toLowerCase().includes("email not confirmed")) {
          throw new Error("Please confirm your email before logging in.");
        }
        throw error;
      }

      const user = data.user;

      if (!user) {
        throw new Error("Login failed. Please try again.");
      }

      if (user.user_metadata?.account_type !== "driver") {
        await client.auth.signOut();
        throw new Error("This account is not registered as a driver.");
      }

      if (!user.email_confirmed_at) {
        await client.auth.signOut();
        throw new Error("Please confirm your email before continuing.");
      }

      loginBtn.textContent = "Checking profile...";

      const profile = await ensureDriverProfile(user);

      // Check admin approval first
      if (profile.approval_status !== "approved") {
        showMessage("KYC submitted. Waiting for admin approval.", true);

        setTimeout(() => {
          window.location.href = "../pending/index.html";
        }, 800);

        return;
      }

      loginBtn.textContent = "Checking KYC...";

      const { data: documents, error: kycError } = await client
        .from("driver_kyc_documents")
        .select("document_type, status")
        .eq("driver_id", user.id);

      if (kycError) throw kycError;

      console.log("DRIVER KYC DOCUMENTS:", documents);

      // Four required documents
      const requiredDocs = [
        "aadhaar",
        "driving_license",
        "vehicle_rc",
        "vehicle_insurance"
      ];

      // Database status is approved
      const approvedDocs = new Set(
        (documents || [])
          .filter(doc => doc.status === "approved")
          .map(doc => doc.document_type)
      );

      const allKycApproved = requiredDocs.every(
        doc => approvedDocs.has(doc)
      );

      if (!allKycApproved) {
        showMessage(
          "Your driver account is approved, but all KYC documents have not yet been approved. Please wait for verification."
        );
        return;
      }

      showMessage("Account approved! Opening dashboard...", true);

      setTimeout(() => {
        window.location.href = "../dashboard/index.html";
      }, 800);

    } catch (error) {
      console.error("Driver login error:", error);
      showMessage(error.message || "Login failed. Please try again.");
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "Login";
    }
  });

  // Forgot Password
  forgotBtn.addEventListener("click", async (event) => {
    event.preventDefault();

    const email = $("email").value.trim().toLowerCase();

    if (!email) {
      showMessage("First enter your registered email address.");
      $("email").focus();
      return;
    }

    forgotBtn.textContent = "Sending...";

    try {
      const redirectURL = new URL(
        "../login/index.html",
        window.location.href
      ).href;

      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: redirectURL
      });

      if (error) throw error;

      showMessage(
        "Password reset link sent. Please check your email.",
        true
      );

    } catch (error) {
      showMessage(error.message);
    } finally {
      forgotBtn.textContent = "Forgot Password?";
    }
  });
});
