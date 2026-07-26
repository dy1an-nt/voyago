const AppError = require("../utils/AppError");

// "Flights Scraper Sky" on RapidAPI (https://rapidapi.com/ntd119/api/flights-sky).
// Endpoint paths, params, and response shape below were verified live against
// the /flights/auto-complete, /flights/search-one-way, and /flights/search-incomplete
// endpoints (2026-07).
const BASE_URL = "https://flights-sky.p.rapidapi.com";
const DEFAULT_HOST = "flights-sky.p.rapidapi.com";

function normalizeAirport(raw) {
  const nav = raw.navigation ?? {};
  const flightParams = nav.relevantFlightParams ?? {};

  return {
    skyId: flightParams.skyId ?? null,
    entityId: flightParams.entityId ?? nav.entityId ?? null,
    name: nav.localizedName ?? raw.presentation?.title ?? null,
    subtitle: raw.presentation?.subtitle ?? null,
    entityType: flightParams.flightPlaceType ?? nav.entityType ?? null,
  };
}

function normalizeItinerary(raw, currency) {
  const leg = raw.legs?.[0] ?? {};

  return {
    id: raw.id ?? null,
    price: raw.price?.raw ?? null,
    currency: currency ?? null,
    carrier: leg.carriers?.marketing?.[0]?.name ?? null,
    departureTime: leg.departure ?? null,
    arrivalTime: leg.arrival ?? null,
    durationMinutes: leg.durationInMinutes ?? null,
    stopCount: leg.stopCount ?? null,
    origin: leg.origin?.displayCode ?? null,
    destination: leg.destination?.displayCode ?? null,
  };
}

// The provider searches asynchronously: a fresh search can come back with
// context.status "incomplete" plus a sessionId, requiring one or more polls
// against /flights/search-incomplete until status is "complete".
function normalizeSearchResult(body, currency) {
  const context = body.data?.context ?? {};
  const itineraries = body.data?.itineraries ?? [];

  return {
    status: context.status ?? null,
    sessionId: context.sessionId ?? null,
    itineraries: itineraries.map((itinerary) => normalizeItinerary(itinerary, currency)),
  };
}

function buildQuery(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) query.set(key, value);
  }
  return query.toString();
}

function createSkyscannerAdapter({
  fetchImpl = fetch,
  apiKey = process.env.SKYSCANNER_API_KEY,
  apiHost = process.env.SKYSCANNER_API_HOST || DEFAULT_HOST,
  baseUrl = BASE_URL,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  maxRateLimitRetries = 2,
} = {}) {
  async function request(path, params) {
    if (!apiKey) {
      throw new AppError(500, "SKYSCANNER_API_KEY is not configured");
    }

    const url = `${baseUrl}${path}?${buildQuery(params)}`;
    let response;
    for (let attempt = 0; attempt <= maxRateLimitRetries; attempt += 1) {
      try {
        response = await fetchImpl(url, {
          headers: { "Content-Type": "application/json", "x-rapidapi-key": apiKey, "x-rapidapi-host": apiHost },
        });
      } catch (err) {
        throw new AppError(502, `Flight provider request failed: ${err.message}`);
      }
      if (response.status !== 429 || attempt === maxRateLimitRetries) break;
      const retryAfter = Number(response.headers?.get?.("retry-after"));
      const delayMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : Math.min(30000, 1000 * (2 ** attempt));
      await sleep(delayMs);
    }

    if (!response.ok) {
      const message = response.status === 429
        ? "Flight provider is temporarily busy; please keep waiting"
        : `Flight provider responded with ${response.status}`;
      throw new AppError(502, message);
    }

    const body = await response.json();
    if (body.status === false) {
      throw new AppError(502, `Skyscanner error: ${body.message ?? "unknown"}`);
    }

    return body;
  }

  // fromEntityId/toEntityId accept either the skyId (e.g. "PARI") from
  // searchAirport's result or the opaque `id` token — we use skyId.
  async function searchAirport(query) {
    const body = await request("/flights/auto-complete", { query });
    return (body.data ?? []).map(normalizeAirport);
  }

  async function searchFlights({
    fromEntityId,
    toEntityId,
    departDate,
    adults = 1,
    children = 0,
    infants = 0,
    cabinClass = "economy",
    currency = "USD",
    market = "US",
    locale = "en-US",
  }) {
    const body = await request("/flights/search-one-way", {
      fromEntityId,
      toEntityId,
      departDate,
      adults: String(adults),
      children: String(children),
      infants: String(infants),
      cabinClass,
      currency,
      market,
      locale,
    });

    return normalizeSearchResult(body, currency);
  }

  // Call repeatedly with the sessionId from searchFlights() while
  // status === "incomplete" to page in the rest of the results.
  async function pollIncompleteSearch({ sessionId, currency = "USD", market = "US", locale = "en-US" }) {
    const body = await request("/flights/search-incomplete", { sessionId, currency, market, locale });
    return normalizeSearchResult(body, currency);
  }

  return { searchAirport, searchFlights, pollIncompleteSearch };
}

module.exports = { createSkyscannerAdapter, normalizeAirport, normalizeItinerary, normalizeSearchResult };
