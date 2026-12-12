
const SUPABASE_URL = "https://rrasauysnqgkktdctdrb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_yV_98zoGmCj51BebHYGDVg_27ot9XHX";

const client = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("kycForm");
  const errorBox = document.getElementById("err");
  const uploadBtn = document.getElementById("uploadBtn");

  const BUCKET = "driver-kyc";
  const MAX_FILE_SIZE = 10 * 1024 * 1024;

  const requiredDocuments = [
    "aadhaar",
    "driving_license",
    "vehicle_rc",
    "vehicle_insurance",
    "profile_photo"
  ];

  // Existing documents may not need to be selected again.
  form.querySelectorAll('input[type="file"]').forEach(input => {
    input.required = false;
  });

  function showMessage(message, success = false) {
    errorBox.textContent = message;
    errorBox.style.color = success ? "green" : "red";
  }

  async function getDriver() {
    const { data, error } = await client.auth.getUser();

    if (error) throw error;

    const user = data.user;

    if (!user) {
      window.location.href = "../login/index.html";
      throw new Error("Please login first.");
    }

    if (user.user_metadata?.account_type !== "driver") {
      await client.auth.signOut();
      window.location.href = "../login/index.html";
      throw new Error("This account is not registered as a driver.");
    }

    if (!user.email_confirmed_at) {
      await client.auth.signOut();
      window.location.href = "../login/index.html";
      throw new Error("Please confirm your email first.");
    }

    return user;
  }

  // Save driver details in existing driver_profiles table
  async function saveDriverDetails(driverId) {
    const mobileNumber =
      document.getElementById("mobile_number").value.trim();

    const city =
      document.getElementById("city").value.trim();

    const vehicleType =
      document.getElementById("vehicle_type").value;

    const vehicleRegistration =
      document.getElementById("vehicle_registration")
        .value.trim().toUpperCase();

    if (!/^[6-9][0-9]{9}$/.test(mobileNumber)) {
      throw new Error("Enter a valid 10-digit mobile number.");
    }

    if (!city) {
      throw new Error("Please enter your city.");
    }

    if (!vehicleType) {
      throw new Error("Please select your vehicle type.");
    }

    if (!vehicleRegistration) {
      throw new Error("Please enter vehicle registration number.");
    }

    const { data, error } = await client
      .from("driver_profiles")
      .update({
        mobile_number: mobileNumber,
        city: city,
        vehicle_type: vehicleType,
        vehicle_registration: vehicleRegistration
      })
      .eq("id", driverId)
      .select("id");

    if (error) throw error;

    if (!data || data.length === 0) {
      throw new Error("Driver profile not found. Please contact support.");
    }
  }

  async function getExistingDocuments(driverId) {
    const { data, error } = await client
      .from("driver_kyc_documents")
      .select("document_type, file_path, status")
      .eq("driver_id", driverId);

    if (error) throw error;

    return new Map(
      (data || []).map(doc => [doc.document_type, doc])
    );
  }

  async function goToPending() {
    showMessage(
      "Driver details and all five KYC documents submitted successfully!",
      true
    );

    uploadBtn.textContent = "KYC Submitted";

    form.querySelectorAll("input, select").forEach(input => {
      input.disabled = true;
    });

    setTimeout(() => {
      window.location.href = "../pending/index.html";
    }, 1500);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("");

    uploadBtn.disabled = true;
    uploadBtn.textContent = "Checking details...";

    try {
      // 1. Verify driver login
      const user = await getDriver();
      const driverId = user.id;

      // 2. Save driver details
      await saveDriverDetails(driverId);

      // 3. Check existing KYC documents
      uploadBtn.textContent = "Checking KYC documents...";

      const existingDocs = await getExistingDocuments(driverId);

      const missingDocuments = requiredDocuments.filter(
        type => !existingDocs.has(type)
      );

      // 4. If all documents already exist
      if (missingDocuments.length === 0) {
        await goToPending();
        return;
      }

      // 5. Validate missing documents
      const uploads = [];

      for (const documentType of missingDocuments) {
        const input = form.querySelector(
          `[data-doc="${documentType}"]`
        );

        const file = input?.files?.[0];

        if (!file) {
          throw new Error(
            `Please select ${documentType.replaceAll("_", " ")} document.`
          );
        }

        if (file.size > MAX_FILE_SIZE) {
          throw new Error(
            `${documentType.replaceAll("_", " ")} must be below 10 MB.`
          );
        }

        uploads.push({ documentType, file });
      }

      // 6. Upload documents one by one
      for (const item of uploads) {
        const { documentType, file } = item;

        uploadBtn.textContent =
          `Uploading ${documentType.replaceAll("_", " ")}...`;

        const extension = file.name.includes(".")
          ? file.name.split(".").pop().toLowerCase()
          : "file";

        const filePath =
          `${driverId}/${documentType}/document.${extension}`;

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

        // 7. Save document record
        const { error: recordError } = await client
          .from("driver_kyc_documents")
          .insert({
            driver_id: driverId,
            document_type: documentType,
            file_path: filePath,
            status: "uploaded"
          });

        if (recordError) {
          await client.storage
            .from(BUCKET)
            .remove([filePath]);

          throw new Error(
            `${documentType} database save failed: ${recordError.message}`
          );
        }

        existingDocs.set(documentType, {
          document_type: documentType,
          file_path: filePath,
          status: "uploaded"
        });
      }

      // 8. Verify all documents
      const allSubmitted = requiredDocuments.every(
        type => existingDocs.has(type)
      );

      if (!allSubmitted) {
        throw new Error("Some KYC documents are still missing.");
      }

      // 9. Go to approval pending page
      await goToPending();

    } catch (error) {
      console.error("KYC submission error:", error);

      showMessage(
        error.message || "KYC submission failed. Please try again."
      );

      uploadBtn.disabled = false;
      uploadBtn.textContent = "Submit KYC";
    }
  });
});
