export const API_BASE_URL = (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ? "http://localhost:3000/api"
    : "/api";

export async function fetchDestinationSuggestions(query) {
    const response = await fetch(`${API_BASE_URL}/destinations/search?q=${encodeURIComponent(query)}`);

    if (!response.ok) {
        throw new Error("Destination search request failed.");
    }

    const data = await response.json();
    return Array.isArray(data.results) ? data.results : [];
}

export async function fetchPopularDestinations(limit = 5) {
    const response = await fetch(`${API_BASE_URL}/destinations/popular?limit=${limit}`);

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
export async function fetchDestinationSummary(name) {
    const cacheKey = name.trim().toLowerCase();

    let response;
    try {
        response = await fetch(`${API_BASE_URL}/destinations/summary?name=${encodeURIComponent(name)}`);
    } catch (error) {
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

export async function fetchDestinationReadiness(name, homeCurrencyCode) {
    const params = new URLSearchParams({ name });
    if (homeCurrencyCode) {
        params.set("homeCurrency", homeCurrencyCode);
    }

    const response = await fetch(`${API_BASE_URL}/destinations/readiness?${params.toString()}`);

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error("Destination readiness request failed.");
    }

    const data = await response.json();
    return data.result;
}

export async function convertCurrency(amount, from, to) {
    const params = new URLSearchParams({ amount, from, to });
    const response = await fetch(`${API_BASE_URL}/currency/convert?${params.toString()}`);

    if (!response.ok) {
        throw new Error("Currency conversion request failed.");
    }

    const data = await response.json();
    return data.result;
}

export async function registerAccount({ name, email, username, password }) {
    const response = await fetch(API_BASE_URL + "/auth/register", {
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
    const response = await fetch(`${API_BASE_URL}/trips`, {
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
    const response = await fetch(API_BASE_URL + "/auth/login", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
    });

    const data = await response.json().catch(() => ({}));
    return { response, data };
}
