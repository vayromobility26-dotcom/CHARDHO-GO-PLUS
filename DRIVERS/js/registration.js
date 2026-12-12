
const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

const client = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

document.addEventListener("DOMContentLoaded", () => {
  let step = 0;
  let vehicle = "";

  const steps = $$(".stp");
  const bars = $$(".steps i");
  const errorBox = $("#err");
  const button = $("#next");

  const BUCKET = "driver-kyc";
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

  function showMessage(message, color = "red") {
    errorBox.style.color = color;
    errorBox.textContent = message;
  }

  function showStep() {
    steps.forEach((el, i) => {
      el.hidden = i !== step;
    });

    bars.forEach((bar, i) => {
      bar.classList.toggle("on", i <= step);
    });

    $("#back").style.visibility =
      step === 0 ? "hidden" : "visible";

    button.textContent =
      step === 2 ? "Create Account" : "Next";
  }

  function validateStep() {
    showMessage("");

    if (step === 0) {
      const name = $("#name").value.trim();
      const phone = $("#phone").value.trim();
      const email = $("#email").value.trim();
      const password = $("#password").value;
      const city = $("#city").value.trim();

      if (name.length < 3) {
        showMessage("Enter your full name.");
        return false;
      }

      if (phone && !/^[6-9]\d{9}$/.test(phone)) {
        showMessage("Enter a valid 10-digit mobile number.");
        return false;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMessage("Enter a valid email address.");
        return false;
      }

      if (password.length < 6) {
        showMessage("Password must contain at least 6 characters.");
        return false;
      }

      if (!city) {
        showMessage("Enter your city.");
        return false;
      }
    }

    if (step === 1) {
      if (!vehicle) {
        showMessage("Select your vehicle type.");
        return false;
      }

      if ($("#vno").value.trim().length < 6) {
        showMessage("Enter a valid vehicle registration number.");
        return false;
      }

      if (!$("#vmodel").value.trim()) {
        showMessage("Enter your vehicle model and year.");
        return false;
      }
    }

    if (step === 2) {
      const fileInputs = $$("[data-doc]");

      for (const input of fileInputs) {
        const file = input.files[0];

        if (!file) {
          showMessage("Please upload all five KYC documents.");
          return false;
        }

        if (file.size > MAX_FILE_SIZE) {
          showMessage(`${input.dataset.doc}: File must be below 10 MB.`);
          return false;
        }
      }
    }

    return true;
  }

  // Vehicle selection
  $$("#vt div").forEach((item) => {
    item.addEventListener("click", () => {
      $$("#vt div").forEach((x) => x.classList.remove("on"));

      item.classList.add("on");
      vehicle = item.dataset.v;
    });
  });

  // Back button
  $("#back").addEventListener("click", () => {
    if (step > 0) {
      step--;
      showMessage("");
      showStep();
    }
  });

  // Upload KYC documents
  async function uploadKYC(driverId) {
    const fileInputs = $$("[data-doc]");

    for (const input of fileInputs) {
      const file = input.files[0];
      const documentType = input.dataset.doc;

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      const filePath =
        `${driverId}/${documentType}/${Date.now()}_${safeName}`;

      const { error: uploadError } = await client.storage
        .from(BUCKET)
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: true
        });

      if (uploadError) {
        throw new Error(
          `${documentType} upload failed: ${uploadError.message}`
        );
      }

      const { error: recordError } = await client
        .from("driver_kyc_documents")
        .insert({
          driver_id: driverId,
          document_type: documentType,
          file_path: filePath,
          status: "uploaded"
        });

      if (recordError) {
        throw new Error(
          `${documentType} record save failed: ${recordError.message}`
        );
      }
    }
  }

  // Create driver profile
  async function saveDriverProfile(driverId) {
    const profile = {
      id: driverId,
      full_name: $("#name").value.trim(),
      email: $("#email").value.trim().toLowerCase(),
      mobile_number: $("#phone").value.trim() || null,
      city: $("#city").value.trim(),
      vehicle_type: vehicle,
      vehicle_registration: $("#vno").value.trim().toUpperCase(),
      vehicle_model: $("#vmodel").value.trim(),
      approval_status: "pending"
    };

    const { error } = await client
      .from("driver_profiles")
      .upsert(profile, { onConflict: "id" });

    if (error) {
      throw new Error("Driver profile save failed: " + error.message);
    }
  }

  // Registration button
  button.addEventListener("click", async () => {
    if (!validateStep()) return;

    if (step < 2) {
      step++;
      showStep();
      return;
    }

    button.disabled = true;
    $("#back").disabled = true;
    button.textContent = "Creating account...";

    try {
      const fullName = $("#name").value.trim();
      const email = $("#email").value.trim().toLowerCase();
      const password = $("#password").value;

      const redirectURL = new URL(
        "../login/index.html",
        window.location.href
      ).href;

      // 1. Create Supabase Auth account
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectURL,
          data: {
            account_type: "driver",
            full_name: fullName,
            mobile_number: $("#phone").value.trim() || null,
            city: $("#city").value.trim(),
            vehicle_type: vehicle,
            vehicle_registration: $("#vno").value.trim().toUpperCase(),
            vehicle_model: $("#vmodel").value.trim()
          }
        }
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Account creation failed. Please try again.");
      }

      // 2. Email confirmation is required
      if (!data.session) {
        showMessage(
          "Account created! Please confirm your email. " +
          "After confirmation, login to complete your driver profile and KYC verification.",
          "green"
        );

        button.textContent = "Account Created";

        setTimeout(() => {
          window.location.href = redirectURL;
        }, 5000);

        return;
      }

      const driverId = data.user.id;

      // 3. Save driver profile
      button.textContent = "Saving driver details...";
      await saveDriverProfile(driverId);

      // 4. Upload KYC documents
      button.textContent = "Uploading KYC documents...";
      await uploadKYC(driverId);

      // 5. Success
      showMessage(
        "Registration completed! Your driver profile and KYC documents are submitted for verification.",
        "green"
      );

      button.textContent = "Registration Completed";

      setTimeout(() => {
        window.location.href = redirectURL;
      }, 3500);

    } catch (error) {
      console.error("Driver registration error:", error);

      showMessage(error.message || "Registration failed. Please try again.");

      button.disabled = false;
      $("#back").disabled = false;
      button.textContent = "Create Account";
    }
  });

  showStep();
});
