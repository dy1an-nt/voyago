const { createSkyscannerAdapter } = require("../adapters/skyscanner.adapter");
const AppError = require("../utils/AppError");
const { estimateRoundTrip } = require("./flightFallback.service");

// A fresh search often comes back "incomplete" with a sessionId that needs
// polling. We poll a bounded number of times server-side so the frontend
// gets a resolved (or best-effort) result in one round trip; if it's still
// incomplete after that, the frontend can hit pollSearch directly as a
// second round trip instead of us blocking the request indefinitely.
const MAX_POLL_ATTEMPTS = 3;
const POLL_INTERVAL_MS = 1500;
const ROUND_TRIP_CACHE_TTL_MS = 30 * 60 * 1000;
const roundTripCache = new Map();

async function searchAirports(query, deps = {}) {
  const { adapter = createSkyscannerAdapter() } = deps;
  return adapter.searchAirport(query);
}

async function searchFlights(params, deps = {}) {
  const {
    adapter = createSkyscannerAdapter(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    maxPollAttempts = MAX_POLL_ATTEMPTS,
    pollIntervalMs = POLL_INTERVAL_MS,
  } = deps;

  let result = await adapter.searchFlights(params);

  let attempts = 0;
  while (result.status === "incomplete" && attempts < maxPollAttempts) {
    await sleep(pollIntervalMs);
    result = await adapter.pollIncompleteSearch({
      sessionId: result.sessionId,
      currency: params.currency,
      market: params.market,
      locale: params.locale,
    });
    attempts += 1;
  }

  return result;
}

async function pollSearch(params, deps = {}) {
  const { adapter = createSkyscannerAdapter() } = deps;
  return adapter.pollIncompleteSearch(params);
}

const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA",
  "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT",
  "VA", "WA", "WV", "WI", "WY", "DC",
]);

function locationParts(value) {
  const pieces = String(value || "").split(",").map((part) => part.trim()).filter(Boolean);
  return { city: pieces[0] || "", qualifier: pieces.slice(1).join(" ") };
}

function scorePlace(place, query, { market = "US", role = "destination" } = {}) {
  if (!place.skyId) return -Infinity;
  const { city, qualifier } = locationParts(query);
  const wanted = city.toLocaleLowerCase();
  const name = String(place.name || "").toLocaleLowerCase();
  const subtitle = String(place.subtitle || "").toLocaleLowerCase();
  let score = 0;
  if (name === wanted) score += 80;
  else if (name.startsWith(wanted)) score += 45;
  else if (name.includes(wanted)) score += 20;
  if (place.entityType === "CITY" || String(place.skyId).endsWith("A")) score += 15;
  if (name.includes("international")) score += 5;
  const wantsUS = US_STATE_CODES.has(qualifier.toUpperCase()) || /\b(usa|us|united states)\b/i.test(qualifier);
  if (wantsUS && subtitle.includes("united states")) score += 100;
  else if (qualifier && subtitle.includes(qualifier.toLocaleLowerCase())) score += 100;
  else if (!qualifier && role === "origin" && market === "US" && subtitle.includes("united states")) score += 55;
  return score;
}

function selectSearchablePlace(results, query, options) {
  const ranked = results
    .map((place, index) => ({ place, index, score: scorePlace(place, query, options) }))
    .filter(({ score }) => Number.isFinite(score))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  if (!ranked.length) throw new AppError(404, `No searchable airport or city was found for ${query}`);
  return ranked[0].place;
}

async function searchAirportWithRetry(adapter, query, sleep, attempts = 3) {
  let results = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    results = await adapter.searchAirport(query);
    if (results.some((place) => place.skyId)) return results;
    if (attempt + 1 < attempts) await sleep(350 * (attempt + 1));
  }
  return results;
}

function bestItinerary(itineraries) {
  const usable = itineraries.filter((itinerary) => Number.isFinite(Number(itinerary.price)));
  const durations = usable.map((item) => Number(item.durationMinutes)).filter((value) => Number.isFinite(value) && value > 0);
  const fastest = durations.length ? Math.min(...durations) : null;
  const score = (item) => {
    const duration = Number(item.durationMinutes);
    const durationPenalty = fastest && Number.isFinite(duration) ? Math.max(0, duration - fastest) * 0.5 : 0;
    const stops = Number(item.stopCount);
    const stopPenalty = Number.isFinite(stops) ? stops * 75 : 0;
    return Number(item.price) + durationPenalty + stopPenalty;
  };
  usable.sort((a, b) => score(a) - score(b) || Number(a.price) - Number(b.price));
  return usable[0] ?? null;
}

async function recommendLiveRoundTrip(params, deps = {}) {
  const cacheKey = JSON.stringify({
    origin: String(params.origin).trim().toLocaleLowerCase(),
    destination: String(params.destination).trim().toLocaleLowerCase(),
    departDate: params.departDate,
    returnDate: params.returnDate,
    adults: Number(params.adults) || 1,
    currency: params.currency || "USD",
  });
  const cached = roundTripCache.get(cacheKey);
  if (!deps.adapter && cached && Date.now() - cached.savedAt < ROUND_TRIP_CACHE_TTL_MS) {
    return cached.result;
  }
  const adapter = deps.adapter ?? createSkyscannerAdapter();
  const sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const sharedDeps = { ...deps, adapter };
  const originQuery = locationParts(params.origin).city;
  const destinationQuery = locationParts(params.destination).city;
  const originResults = await searchAirportWithRetry(adapter, originQuery, sleep);
  const destinationResults = await searchAirportWithRetry(adapter, destinationQuery, sleep);
  const originPlace = selectSearchablePlace(originResults, params.origin, { market: params.market, role: "origin" });
  const destinationPlace = selectSearchablePlace(destinationResults, params.destination, { market: params.market, role: "destination" });
  const searchOptions = {
    adults: params.adults,
    children: params.children,
    infants: params.infants,
    cabinClass: params.cabinClass,
    currency: params.currency,
    market: params.market,
    locale: params.locale,
  };

  const outboundResult = await searchFlights({
      ...searchOptions,
      fromEntityId: originPlace.skyId,
      toEntityId: destinationPlace.skyId,
      departDate: params.departDate,
    }, sharedDeps);
  const returnResult = await searchFlights({
      ...searchOptions,
      fromEntityId: destinationPlace.skyId,
      toEntityId: originPlace.skyId,
      departDate: params.returnDate,
    }, sharedDeps);

  const outbound = bestItinerary(outboundResult.itineraries ?? []);
  const inbound = bestItinerary(returnResult.itineraries ?? []);
  if (!outbound || !inbound) {
    throw new AppError(404, "No complete round-trip flight recommendation was found for those dates");
  }
  const currency = outbound.currency || inbound.currency || params.currency || "USD";

  const recommendation = {
    originPlace,
    destinationPlace,
    outbound,
    return: inbound,
    totalPrice: Math.round((Number(outbound.price) + Number(inbound.price)) * 100) / 100,
    currency,
    searchedAt: new Date().toISOString(),
  };
  if (!deps.adapter) roundTripCache.set(cacheKey, { result: recommendation, savedAt: Date.now() });
  return recommendation;
}

async function recommendRoundTrip(params, deps = {}) {
  if (deps.adapter) return recommendLiveRoundTrip(params, deps);
  let timeout;
  try {
    return await Promise.race([
      recommendLiveRoundTrip(params, deps),
      new Promise((resolve, reject) => {
        timeout = setTimeout(() => reject(new Error("Live flight lookup timed out")), 12000);
      }),
    ]);
  } catch (error) {
    return estimateRoundTrip(params);
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  searchAirports,
  searchFlights,
  pollSearch,
  recommendRoundTrip,
  bestItinerary,
  scorePlace,
  selectSearchablePlace,
  searchAirportWithRetry,
};
