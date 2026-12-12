function findDestination(name) {
  const query = String(name || "").trim().toLowerCase();
  return DEMO_DESTINATIONS.find((place) => place.name.toLowerCase() === query) || null;
}

function distanceInKm(from, to) {
  const toRad = (degrees) => degrees * Math.PI / 180;
  const latitudeDifference = toRad(to.lat - from.lat);
  const longitudeDifference = toRad(to.lng - from.lng);
  const latitudeFrom = toRad(from.lat);
  const latitudeTo = toRad(to.lat);
  const haversine = Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(latitudeFrom) * Math.cos(latitudeTo) * Math.sin(longitudeDifference / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function estimateTravelMinutes(vehicleKey, straightLineKm) {
  const plan = SAMPLE_PRICING[vehicleKey];
  return Math.max(plan.etaMinutes, Math.round(straightLineKm / plan.averageSpeedKmh * 60));
}

function estimateFare(vehicleKey, straightLineKm) {
  const plan = SAMPLE_PRICING[vehicleKey];
  return Math.max(plan.minimumFare, Math.round(plan.base + plan.perKm * straightLineKm));
}

function createReference() {
  return "CG-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}

// --- Supabase Booking Integration ---

let supabaseBooking = null;

function getSupabaseBooking() {
  if (supabaseBooking) return supabaseBooking;
  const config = window.CHARDHO_SUPABASE_CONFIG;
  if (!config || !config.url || !config.publishableKey) {
    console.error("Supabase not configured for bookings");
    return null;
  }
  if (typeof window.supabase === "undefined" || !window.supabase.createClient) {
    console.error("Supabase client library not loaded for bookings");
    return null;
  }
  supabaseBooking = window.supabase.createClient(config.url, config.publishableKey);
  return supabaseBooking;
}

function getDemoUser() {
  // Prefer Supabase profile if available
  if (window.currentSupabaseProfile && window.currentSupabaseProfile.authenticated) {
    return {
      userId: window.currentSupabaseProfile.id,
      name: window.currentSupabaseProfile.name,
      email: window.currentSupabaseProfile.email,
      mobile: window.currentSupabaseProfile.mobile,
      authenticated: true
    };
  }
  // Fall back to demo session
  try {
    const session = JSON.parse(sessionStorage.getItem("chardhoDemoSession") || "null");
    if (session && session.authenticated) return session;
  } catch (e) {}
  return null;
}

async function saveBookingToSupabase(booking) {
  const client = getSupabaseBooking();
  if (!client) return { success: false, error: "Supabase not available" };

  const user = getDemoUser();
  try {
    const { data, error } = await client
      .from("bookings")
      .insert([
        {
          reference: booking.reference,
          user_id: user ? user.userId : null,
          user_name: user ? user.name : "Guest",
          user_email: user ? user.email : "",
          user_mobile: user ? user.mobile : "",
          pickup: booking.pickupLabel,
          pickup_lat: booking.pickup ? booking.pickup.lat : null,
          pickup_lng: booking.pickup ? booking.pickup.lng : null,
          destination: booking.destinationName,
          destination_lat: booking.destination ? booking.destination.lat : null,
          destination_lng: booking.destination ? booking.destination.lng : null,
          vehicle: booking.vehicleLabel,
          distance_km: booking.distanceKm,
          estimated_minutes: booking.estimatedMinutes,
          estimated_fare: booking.fare,
          status: "pending",
          created_at: new Date().toISOString()
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    console.error("Booking save error:", error);
    return { success: false, error: error.message || "Failed to save booking" };
  }
}
