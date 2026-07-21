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

export async function fetchDestinationSummary(name) {
    const response = await fetch(`${API_BASE_URL}/destinations/summary?name=${encodeURIComponent(name)}`);

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error("Destination summary request failed.");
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
