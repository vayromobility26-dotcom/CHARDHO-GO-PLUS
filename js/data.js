const DEMO_PROFILES_KEY = "chardhoDemoProfiles";

const DEMO_DESTINATIONS = [
  { name: "Hindupur Bus Stand", lat: 13.8277, lng: 77.4930 },
  { name: "Hindupur Railway Station", lat: 13.8203, lng: 77.4885 },
  { name: "Clock Tower Circle", lat: 13.8286, lng: 77.4950 },
  { name: "Government Hospital, Hindupur", lat: 13.8318, lng: 77.4987 },
  { name: "Lepakshi Temple", lat: 13.8035, lng: 77.6082 },
  { name: "Penukonda Fort", lat: 14.0833, lng: 77.5960 }
];

const SAMPLE_PRICING = {
  bike: { label: "Bike", base: 20, perKm: 7, minimumFare: 30, seats: 1, etaMinutes: 3, averageSpeedKmh: 24 },
  auto: { label: "Auto", base: 30, perKm: 11, minimumFare: 50, seats: 3, etaMinutes: 5, averageSpeedKmh: 20 },
  cab: { label: "Cab", base: 60, perKm: 16, minimumFare: 90, seats: 4, etaMinutes: 8, averageSpeedKmh: 30 }
};

function findDestination(name) {
  const query = String(name || "").trim().toLowerCase();
  return DEMO_DESTINATIONS.find((place) => place.name.toLowerCase() === query) || null;
}

function readDemoProfiles() {
  const profiles = JSON.parse(localStorage.getItem(DEMO_PROFILES_KEY) || "{}");
  if (!profiles || Array.isArray(profiles) || typeof profiles !== "object") {
    throw new Error("Saved demo profiles have an invalid format.");
  }
  return profiles;
}

function migrateLegacyLocationProfiles() {
  const profiles = readDemoProfiles();
  let changed = false;
  Object.values(profiles).forEach((profile) => {
    if (profile && typeof profile === "object" && Object.prototype.hasOwnProperty.call(profile, "location")) {
      delete profile.location;
      changed = true;
    }
  });
  if (changed) localStorage.setItem(DEMO_PROFILES_KEY, JSON.stringify(profiles));
}

function loadDemoProfile(mobile) {
  const profiles = readDemoProfiles();
  const profile = profiles[mobile] || null;
  if (profile && typeof profile === "object" && Object.prototype.hasOwnProperty.call(profile, "location")) {
    delete profile.location;
    localStorage.setItem(DEMO_PROFILES_KEY, JSON.stringify(profiles));
  }
  return profile;
}

function saveDemoProfile(profile) {
  const profiles = readDemoProfiles();
  const cleanProfile = { ...profile };
  delete cleanProfile.location;
  profiles[profile.mobile] = { ...profiles[profile.mobile], ...cleanProfile };
  localStorage.setItem(DEMO_PROFILES_KEY, JSON.stringify(profiles));
  return profiles[profile.mobile];
}
