const { createSkyscannerAdapter } = require("../adapters/skyscanner.adapter");
const { defaultNominatimAdapter } = require("../adapters/nominatim.adapter");
const { createGeoapifyAdapter } = require("../adapters/geoapify.adapter");
const AppError = require("../utils/AppError");
const { estimateRoundTrip, findAirport, findNearestMajorAirport } = require("./flightFallback.service");

// A fresh search often comes back "incomplete" with a sessionId that needs
// polling. We poll a bounded number of times server-side so the frontend
// gets a resolved (or best-effort) result in one round trip; if it's still
// incomplete after that, the frontend can hit pollSearch directly as a
// second round trip instead of us blocking the request indefinitely.
const MAX_POLL_ATTEMPTS = 3;
const POLL_INTERVAL_MS = 1500;
const ROUND_TRIP_CACHE_TTL_MS = 30 * 60 * 1000;
const roundTripCache = new Map();

function createOriginGeocoder(deps = {}) {
  if (deps.geocoder) return deps.geocoder;
  if (process.env.GEOCODING_API_KEY) return createGeoapifyAdapter();
  return defaultNominatimAdapter;
}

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
const US_STATE_NAMES = new Set([
  "ALABAMA", "ALASKA", "ARIZONA", "ARKANSAS", "CALIFORNIA", "COLORADO", "CONNECTICUT",
  "DELAWARE", "FLORIDA", "GEORGIA", "HAWAII", "IDAHO", "ILLINOIS", "INDIANA", "IOWA",
  "KANSAS", "KENTUCKY", "LOUISIANA", "MAINE", "MARYLAND", "MASSACHUSETTS", "MICHIGAN",
  "MINNESOTA", "MISSISSIPPI", "MISSOURI", "MONTANA", "NEBRASKA", "NEVADA", "NEW HAMPSHIRE",
  "NEW JERSEY", "NEW MEXICO", "NEW YORK", "NORTH CAROLINA", "NORTH DAKOTA", "OHIO",
  "OKLAHOMA", "OREGON", "PENNSYLVANIA", "RHODE ISLAND", "SOUTH CAROLINA", "SOUTH DAKOTA",
  "TENNESSEE", "TEXAS", "UTAH", "VERMONT", "VIRGINIA", "WASHINGTON", "WEST VIRGINIA",
  "WISCONSIN", "WYOMING", "DISTRICT OF COLUMBIA",
]);

function locationParts(value) {
  const pieces = String(value || "").split(",").map((part) => part.trim()).filter(Boolean);
  return { city: pieces[0] || "", qualifier: pieces.slice(1).join(" ") };
}

function isExplicitUSLocation(query) {
  const { qualifier } = locationParts(query);
  const tokens = qualifier.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const upperQualifier = qualifier.toUpperCase();
  return tokens.some((token) => US_STATE_CODES.has(token))
    || [...US_STATE_NAMES].some((state) => new RegExp(`\\b${state}\\b`).test(upperQualifier))
    // Scan the whole query for the ZIP, not just the qualifier: a bare "94132"
    // has no comma, so locationParts leaves the qualifier empty, every check
    // here missed it, and it fell through to the unfiltered geocoder and
    // resolved to Palanga, Lithuania. State codes deliberately stay on the
    // qualifier - a two-letter token inside a city name ("La Paz" -> LA)
    // would otherwise be read as Louisiana.
    || /\b\d{5}(?:-\d{4})?\b/.test(query)
    || /\b(USA|US|UNITED STATES)\b/i.test(qualifier);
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
  const wantsUS = isExplicitUSLocation(query);
  // For an explicitly U.S. address, never accept an ambiguous or foreign
  // provider result. Missing country metadata is not affirmative U.S.
  // evidence; geocoding the complete address is safer than guessing.
  if (wantsUS && !/\b(united states|usa|us)\b/i.test(subtitle)) return -Infinity;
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

async function resolveSearchablePlace(adapter, query, options, deps = {}) {
  const sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  // Current-location input is U.S.-only (City, State, ZIP). Resolve it by
  // coordinates before consulting airport autocomplete; same-named foreign
  // cities must never compete with the supplied U.S. address.
  if (options?.role === "origin" && isExplicitUSLocation(query)) {
    const geocoder = createOriginGeocoder(deps);
    const coordinates = await geocoder.geocode(query);
    if (!coordinates) throw new AppError(404, `The U.S. address could not be located: ${query}`);
    const airport = findNearestMajorAirport(coordinates);
    if (!airport || airport.country !== "US") {
      throw new AppError(404, `No U.S. airport was found near ${query}`);
    }
    return {
      skyId: airport.code,
      entityId: airport.code,
      name: airport.name,
      subtitle: `${airport.city}, United States`,
      entityType: "AIRPORT",
    };
  }
  // Try the complete address first. Postal codes and regions can disambiguate
  // similarly named cities, while a city-only retry preserves provider
  // compatibility for major destinations.
  const queries = [...new Set([String(query).trim(), locationParts(query).city].filter(Boolean))];
  for (const airportQuery of queries) {
    const results = await searchAirportWithRetry(adapter, airportQuery, sleep);
    if (results.some((place) => place.skyId)) {
      try {
        return selectSearchablePlace(results, query, options);
      } catch (error) {
        if (error.statusCode !== 404) throw error;
        // A same-named city in the wrong country is not a valid match. Keep
        // trying and ultimately resolve the full address by coordinates.
      }
    }
  }

  const geocoder = deps.geocoder ?? defaultNominatimAdapter;
  const coordinates = await geocoder.geocode(query);
  const airport = findNearestMajorAirport(coordinates);
  if (!airport) throw new AppError(404, `No searchable airport or city was found for ${query}`);
  return {
    skyId: airport.code,
    entityId: airport.code,
    name: airport.name,
    subtitle: airport.country === "US" ? `${airport.city}, United States` : airport.city,
    entityType: "AIRPORT",
  };
}

async function resolveFallbackAirport(location, deps = {}) {
  const isUSAddress = isExplicitUSLocation(location);
  // Never resolve a U.S. City/State/ZIP by city name alone. That discarded
  // the state and ZIP and allowed Campbell, CA to match Campbell River, Canada.
  if (!isUSAddress) {
    try {
      return findAirport(location);
    } catch (error) {
      if (error.statusCode !== 404) throw error;
    }
  }
  const geocoder = isUSAddress
    ? createOriginGeocoder(deps)
    : (deps.geocoder ?? defaultNominatimAdapter);
  const coordinates = await geocoder.geocode(location);
  if (!coordinates) throw new AppError(404, `The address could not be located: ${location}`);
  const airport = findNearestMajorAirport(coordinates);
  if (!airport) throw new AppError(404, `No airport was found near ${location}`);
  return airport;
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
  const originPlace = await resolveSearchablePlace(adapter, params.origin, { market: params.market, role: "origin" }, { ...deps, sleep });
  const destinationPlace = await resolveSearchablePlace(adapter, params.destination, { market: params.market, role: "destination" }, { ...deps, sleep });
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
  if (deps.adapter && !deps.fallbackOnError) return recommendLiveRoundTrip(params, deps);
  let timeout;
  try {
    return await Promise.race([
      recommendLiveRoundTrip(params, deps),
      new Promise((resolve, reject) => {
        timeout = setTimeout(() => reject(new Error("Live flight lookup timed out")), 12000);
      }),
    ]);
  } catch (error) {
    const [origin, destination] = await Promise.all([
      resolveFallbackAirport(params.origin, deps),
      resolveFallbackAirport(params.destination, deps),
    ]);
    return estimateRoundTrip(params, { origin, destination });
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
  resolveSearchablePlace,
  resolveFallbackAirport,
  isExplicitUSLocation,
  createOriginGeocoder,
};
