import { fetchDatabaseTrips } from "../api/client.js";

const TRIPS_STORAGE_KEY = "voyagoTrips";
const DAY_MS = 24 * 60 * 60 * 1000;

// tripStatus() keys mapped to the Badge component's variants.
export const TRIP_BADGE_STATUS = { coming: "upcoming", "in-progress": "progress", finished: "completed" };

function readLocalTrips() {
    try {
        const trips = JSON.parse(localStorage.getItem(TRIPS_STORAGE_KEY));
        return Array.isArray(trips) ? trips : [];
    } catch {
        return [];
    }
}

function writeLocalTrips(trips) {
    localStorage.setItem(TRIPS_STORAGE_KEY, JSON.stringify(trips));
}

// Drops a trip from the local (guest/unsynced) trip list, and clears every
// per-trip cache key a database-backed trip can accumulate elsewhere in the
// app, so a deleted trip doesn't leave stale data behind for a reused tripId.
export function removeLocalTrip({ id, tripId }) {
    writeLocalTrips(readLocalTrips().filter((trip) => trip.id !== id && trip.tripId !== tripId));
    if (!tripId) return;
    localStorage.removeItem(`voyagoTripContext:${tripId}`);
    localStorage.removeItem(`voyagoAccommodation:${tripId}`);
    localStorage.removeItem(`voyagoFlightRecommendation:${tripId}`);
    localStorage.removeItem(`voyagoFlightRecommendation:v2:${tripId}`);
    localStorage.removeItem(`voyagoFlightRecommendation:v3:${tripId}`);
    localStorage.removeItem(`voyagoFlightRecommendation:v4:${tripId}`);
    localStorage.removeItem(`voyagoFlightRecommendation:v5:${tripId}`);
    sessionStorage.removeItem(`voyagoAccommodationRecommendations:${tripId}`);
}

function parseLocalDate(dateString) {
    const [year, month, day] = String(dateString).split("-").map(Number);
    return new Date(year, month - 1, day);
}

export function formatDate(dateString) {
    const date = parseLocalDate(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export function tripDuration(trip) {
    const start = parseLocalDate(trip.startDate);
    const end = parseLocalDate(trip.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
    return Math.max(1, Math.round((end - start) / DAY_MS) + 1);
}

export function tripStatus(trip) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = parseLocalDate(trip.startDate);
    const end = parseLocalDate(trip.endDate);
    if (today < start) return { key: "coming", label: "Upcoming" };
    if (today > end) return { key: "finished", label: "Finished" };
    return { key: "in-progress", label: "In Progress" };
}

export function tripParams(trip) {
    const params = new URLSearchParams({
        destination: trip.destination,
        startDate: trip.startDate,
        endDate: trip.endDate,
    });
    if (trip.tripId) params.set("tripId", trip.tripId);
    return params;
}

function normalizeDatabaseTrip(trip) {
    const name = String(trip.name || "").trim();
    return {
        id: `database-${trip.tripId}`,
        tripId: trip.tripId,
        destination: name.replace(/\s+Trip$/i, "") || "Trip",
        startDate: String(trip.startDate || "").slice(0, 10),
        endDate: String(trip.endDate || "").slice(0, 10),
        createdAt: trip.createdAt,
    };
}

// Authenticated users read from the backend; guests (or a failed request)
// fall back to trips saved locally by the trip wizard.
export async function loadTrips({ signal } = {}) {
    if (localStorage.getItem("token")) {
        try {
            const databaseTrips = await fetchDatabaseTrips({ signal });
            if (Array.isArray(databaseTrips)) return databaseTrips.map(normalizeDatabaseTrip);
        } catch (error) {
            // A cancelled request is not an outage - falling back here would
            // resolve an aborted load with local trips as if they were fresh.
            if (error?.name === "AbortError") throw error;
            // Fall back to browser-saved trips if the authenticated API is unavailable.
        }
    }
    return readLocalTrips();
}

// Records a just-created trip in the local list so the guest/offline fallback
// in loadTrips() can show it before (or instead of) the database round trip.
export function saveWizardTrip({ destination, startDate, endDate, tripId = null }) {
    const name = String(destination || "").trim();
    if (!name || !startDate || !endDate) return null;
    const trip = {
        id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
        destination: name,
        startDate,
        endDate,
        createdAt: new Date().toISOString(),
        tripId,
    };
    writeLocalTrips([trip, ...readLocalTrips()]);
    return trip;
}
