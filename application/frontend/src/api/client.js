export const API_BASE_URL = (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ? "http://localhost:3000/api"
    : "/api";

// A network-level failure (backend down, offline, DNS, CORS) rejects with the
// browser's own wording — "Failed to fetch" in Chrome, "Load failed" in Safari —
// which then renders verbatim to the traveler. Every request goes through here so
// one message covers every page. Aborts are rethrown untouched: callers tell a
// cancelled request from a real failure by `error.name === "AbortError"`.
async function apiFetch(input, init) {
    try {
        return await fetch(input, init);
    } catch (error) {
        if (error?.name === "AbortError") throw error;
        const networkError = new Error("Can't reach VoyaGo right now. Check your connection and try again.");
        networkError.name = "NetworkError";
        networkError.cause = error;
        throw networkError;
    }
}

export async function fetchDestinationSuggestions(query, { signal } = {}) {
    const response = await apiFetch(`${API_BASE_URL}/destinations/search?q=${encodeURIComponent(query)}`, { signal });

    if (!response.ok) {
        throw new Error("Destination search request failed.");
    }

    const data = await response.json();
    return Array.isArray(data.results) ? data.results : [];
}

// Explicit, user-triggered live lookup. Unlike /destinations/search, which is
// database-only and safe to call as the traveler types, this one reaches an
// external geocoder — so it is never debounced or fired automatically, only in
// response to a deliberate action. The provider failing is handled server-side
// by degrading to seeded database results, so a 200 here is always renderable.
export async function fetchLiveDestinations(query, { limit = 5, signal } = {}) {
    const params = new URLSearchParams({ q: query, limit: String(limit) });
    const response = await apiFetch(`${API_BASE_URL}/destinations/search/live?${params}`, { signal });

    if (!response.ok) {
        throw new Error("Live location search is unavailable right now.");
    }

    const data = await response.json();
    return {
        query: data.query ?? query,
        source: data.source ?? "live",
        results: Array.isArray(data.results) ? data.results : [],
    };
}

export async function fetchPopularDestinations(limit = 5, { signal } = {}) {
    const response = await apiFetch(`${API_BASE_URL}/destinations/popular?limit=${limit}`, { signal });

    if (!response.ok) {
        throw new Error("Popular destinations request failed.");
    }

    const data = await response.json();
    return Array.isArray(data.results) ? data.results : [];
}

const DESTINATION_SUMMARY_CACHE_KEY = "voyago:destinationSummaryCache";

function readSummaryCache() {
    try {
        return JSON.parse(localStorage.getItem(DESTINATION_SUMMARY_CACHE_KEY)) || {};
    } catch (error) {
        return {};
    }
}

function cacheDestinationSummary(cacheKey, result) {
    try {
        const cache = readSummaryCache();
        cache[cacheKey] = result;
        localStorage.setItem(DESTINATION_SUMMARY_CACHE_KEY, JSON.stringify(cache));
    } catch (error) {
        // localStorage unavailable (private browsing, quota) — caching is best-effort.
    }
}

// Falls back to the last successfully fetched summary for this destination
// when the API is unreachable, so a backend outage doesn't blank the page
// for destinations the user already viewed this session.
export async function fetchDestinationSummary(name, { signal } = {}) {
    const cacheKey = name.trim().toLowerCase();

    let response;
    try {
        response = await apiFetch(`${API_BASE_URL}/destinations/summary?name=${encodeURIComponent(name)}`, { signal });
    } catch (error) {
        // A cancelled request is not an outage. Without this an abort resolves
        // with cached data, so a route change can land a stale summary on the
        // page it navigated away from.
        if (error?.name === "AbortError") throw error;
        const cached = readSummaryCache()[cacheKey];
        if (cached) return { ...cached, stale: true };
        throw error;
    }

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        const cached = readSummaryCache()[cacheKey];
        if (cached) return { ...cached, stale: true };
        throw new Error("Destination summary request failed.");
    }

    const data = await response.json();
    cacheDestinationSummary(cacheKey, data.result);
    return data.result;
}

export async function fetchDestinationReadiness(name, homeCurrencyCode, { signal } = {}) {
    const params = new URLSearchParams({ name });
    if (homeCurrencyCode) {
        params.set("homeCurrency", homeCurrencyCode);
    }

    const response = await apiFetch(`${API_BASE_URL}/destinations/readiness?${params.toString()}`, { signal });

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error("Destination readiness request failed.");
    }

    const data = await response.json();
    return data.result;
}

export async function convertCurrency(amount, from, to, { signal } = {}) {
    const params = new URLSearchParams({ amount, from, to });
    const response = await apiFetch(`${API_BASE_URL}/currency/convert?${params.toString()}`, { signal });

    if (!response.ok) {
        throw new Error("Currency conversion request failed.");
    }

    const data = await response.json();
    return data.result;
}

export async function fetchCurrencies({ signal } = {}) {
    const response = await apiFetch(`${API_BASE_URL}/currency`, { signal });

    if (!response.ok) {
        throw new Error("Currency list request failed.");
    }

    const data = await response.json();
    return Array.isArray(data.results) ? data.results : [];
}

export async function registerAccount({ name, email, username, password }) {
    const response = await apiFetch(API_BASE_URL + "/auth/register", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ name, email, username, password }),
    });

    const data = await response.json().catch(() => ({}));
    return { response, data };
}

export async function createTrip({ name, description, startDate, endDate, destinationId }) {
    const token = localStorage.getItem("token");
    const response = await apiFetch(`${API_BASE_URL}/trips`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, description, startDate, endDate, destinationId }),
    });

    const data = await response.json().catch(() => ({}));
    return { response, data };
}

export async function loginAccount({ email, password }) {
    const response = await apiFetch(API_BASE_URL + "/auth/login", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
    });

    const data = await response.json().catch(() => ({}));
    return { response, data };
}

function extractApiError(data, fallback) {
    if (typeof data?.error === "string") return data.error;
    if (typeof data?.error?.message === "string") return data.error.message;
    if (typeof data?.message === "string") return data.message;
    return fallback;
}

async function authenticatedRequest(path, { method = "GET", body, signal } = {}) {
    const token = localStorage.getItem("token");
    if (!token) {
        const error = new Error("Please log in to continue.");
        error.status = 401;
        throw error;
    }

    const response = await apiFetch(`${API_BASE_URL}${path}`, {
        method,
        signal,
        headers: {
            "Authorization": `Bearer ${token}`,
            ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    const data = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = response.status === 401
            ? new Error("Your login has expired. Please log in again.")
            : new Error(extractApiError(data, `Request failed (${response.status})`));
        // Callers distinguish an expired session from a plain failure so the
        // page can offer a re-login instead of a generic error.
        error.status = response.status;
        throw error;
    }
    return data;
}

export async function createDatabaseTrip(payload) {
    return authenticatedRequest("/trips", { method: "POST", body: payload });
}

export async function deleteDatabaseTrip(tripId) {
    return authenticatedRequest(`/trips/${tripId}`, { method: "DELETE" });
}

export async function createTripBudget(tripId, payload) {
    return authenticatedRequest(`/trips/${tripId}/budget`, { method: "POST", body: payload });
}

export async function fetchTripBudget(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/budget`, { signal });
}

export async function addTripInterest(tripId, keyword) {
    return authenticatedRequest(`/trips/${tripId}/interests`, {
        method: "POST",
        body: { keyword },
    });
}

export async function requestTripRecommendations(tripId) {
    return authenticatedRequest(`/trips/${tripId}/recommendations`, { method: "POST" });
}

export async function requestReplacementCandidates(tripId, payload, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/recommendations/replacements`, { method: "POST", body: payload, signal });
}

export async function createItineraryItem(tripId, item) {
    return authenticatedRequest(`/trips/${tripId}/itinerary`, { method: "POST", body: item });
}

export async function fetchTripInterests(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/interests`, { signal });
}

export async function deleteTripInterest(tripId, interestId) {
    return authenticatedRequest(`/trips/${tripId}/interests/${interestId}`, { method: "DELETE" });
}

export async function createItineraryItems(tripId, items) {
    return authenticatedRequest(`/trips/${tripId}/itinerary/bulk`, { method: "POST", body: { items } });
}

export async function deleteItineraryItem(tripId, itemId) {
    return authenticatedRequest(`/trips/${tripId}/itinerary/${itemId}`, { method: "DELETE" });
}

export async function fetchDatabaseTrip(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}`, { signal });
}

export async function updateItineraryItem(tripId, itemId, patch) {
    return authenticatedRequest(`/trips/${tripId}/itinerary/${itemId}`, { method: "PATCH", body: patch });
}

export async function createTravelSegment(tripId, payload) {
    return authenticatedRequest(`/trips/${tripId}/itinerary/travel-segments`, { method: "POST", body: payload });
}

export async function fetchTripAdvisories(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/advisories`, { signal });
}

export async function updateActivityWarning(tripId, warningKey, status) {
    return authenticatedRequest(`/trips/${tripId}/advisories/warnings/${warningKey}`, {
        method: "PATCH",
        body: { status },
    });
}

export async function fetchHealthRequirements(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/health-requirements`, { signal });
}

export async function updateHealthRequirement(tripId, healthRequirementId, isCompleted) {
    return authenticatedRequest(`/trips/${tripId}/health-requirements/${healthRequirementId}`, {
        method: "PATCH",
        body: { isCompleted },
    });
}

export async function fetchPackingItems(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/packing-items`, { signal });
}

export async function createPackingItem(tripId, item) {
    return authenticatedRequest(`/trips/${tripId}/packing-items`, { method: "POST", body: item });
}

export async function updatePackingItem(tripId, itemId, patch) {
    return authenticatedRequest(`/trips/${tripId}/packing-items/${itemId}`, { method: "PATCH", body: patch });
}

export async function deletePackingItem(tripId, itemId) {
    return authenticatedRequest(`/trips/${tripId}/packing-items/${itemId}`, { method: "DELETE" });
}

export async function fetchDestinationPlaces(destinationId, { type = "All", live = false, signal } = {}) {
    const params = new URLSearchParams({ type });
    const suffix = live ? "/live" : "";
    const response = await apiFetch(`${API_BASE_URL}/destinations/${destinationId}/places${suffix}?${params}`, { signal });
    if (!response.ok) throw new Error(live ? "Live place search failed." : "Saved places could not be loaded.");
    return response.json();
}

export async function fetchTripGroup(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/group`, { signal });
}

export async function createTripGroup(tripId, groupName) {
    return authenticatedRequest(`/trips/${tripId}/group`, { method: "POST", body: { groupName } });
}

export async function updateGroupApproval(tripId, approved) {
    return authenticatedRequest(`/trips/${tripId}/group/approval`, { method: "PATCH", body: { approved } });
}

export async function fetchAccommodationRecommendations(tripId, travelers = 1, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/accommodations?travelers=${encodeURIComponent(travelers)}`, { signal });
}

export async function fetchDatabaseTrips({ signal } = {}) {
    return authenticatedRequest("/trips", { signal });
}

export async function fetchExpenses(tripId, { signal } = {}) {
    return authenticatedRequest(`/trips/${tripId}/expenses`, { signal });
}

export async function createExpense(tripId, expense) {
    return authenticatedRequest(`/trips/${tripId}/expenses`, { method: "POST", body: expense });
}

export async function deleteExpense(tripId, expenseId) {
    return authenticatedRequest(`/trips/${tripId}/expenses/${expenseId}`, { method: "DELETE" });
}

export async function fetchCurrentTraveler({ signal } = {}) {
    return authenticatedRequest("/travelers/me", { signal });
}

export async function updateCurrentTraveler(patch) {
    return authenticatedRequest("/travelers/me", { method: "PATCH", body: patch });
}

export async function fetchNotifications({ signal } = {}) {
    return authenticatedRequest("/notifications", { signal });
}

export async function markNotificationRead(notificationId, isRead = true) {
    return authenticatedRequest(`/notifications/${notificationId}/read`, {
        method: "PATCH",
        body: { isRead },
    });
}

export async function markAllNotificationsRead() {
    return authenticatedRequest("/notifications/read-all", { method: "PATCH" });
}

export async function fetchRoundTripFlight({ origin, destination, departDate, returnDate, adults = 1 }, { signal } = {}) {
    const params = new URLSearchParams({
        origin,
        destination,
        departDate,
        returnDate,
        adults: String(adults),
        currency: "USD",
        market: "US",
        locale: "en-US",
    });
    const response = await apiFetch(`${API_BASE_URL}/flights/round-trip?${params}`, { signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(extractApiError(data, "Live round-trip flights are unavailable for this route."));
        error.status = response.status;
        error.retryAfter = Number(response.headers.get("Retry-After")) || null;
        throw error;
    }
    return data.result;
}
