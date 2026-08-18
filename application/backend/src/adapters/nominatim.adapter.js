const AppError = require("../utils/AppError");

const BASE_URL = "https://nominatim.openstreetmap.org";
const DEFAULT_USER_AGENT = "SciberDragons/1.0 (voyago@sfsu.edu)";

function normalizeResult(raw) {
  return {
    latitude: Number(raw.lat),
    longitude: Number(raw.lon),
    displayName: raw.display_name ?? null,
    type: raw.type ?? null,
  };
}

function normalizePlaceResult(raw) {
  const address = raw.address ?? {};
  const name =
    address.city ??
    address.town ??
    address.village ??
    address.municipality ??
    address.hamlet ??
    raw.name ??
    null;
  const countryCode =
    typeof address.country_code === "string" ? address.country_code.toUpperCase() : null;

  if (!name || !address.country || !countryCode) return null;

  return {
    name,
    countryName: address.country,
    countryCode,
    latitude: Number(raw.lat),
    longitude: Number(raw.lon),
    displayName: raw.display_name ?? null,
    type: raw.addresstype ?? raw.type ?? null,
  };
}

const MIN_INTERVAL_MS = 1000;

// Nominatim's usage policy requires a descriptive User-Agent on every request
// (see application/credentials/API_Keys_info.md) — requests without one get blocked.
function createNominatimAdapter({
  fetchImpl = fetch,
  baseUrl = BASE_URL,
  userAgent = process.env.NOMINATIM_USER_AGENT || DEFAULT_USER_AGENT,
  minIntervalMs = MIN_INTERVAL_MS,
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  // Nominatim's usage policy caps requests at 1/sec. Every search call is
  // funneled through this queue and delayed as needed so a caller looping
  // over many destinations (e.g. a lat/long backfill job) can't accidentally
  // burst past the limit and get the server's IP rate-limited or banned.
  let queue = Promise.resolve();
  let nextAvailableAt = 0;

  function throttle() {
    queue = queue.then(async () => {
      const wait = nextAvailableAt - now();
      if (wait > 0) await sleep(wait);
      nextAvailableAt = now() + minIntervalMs;
    });
    return queue;
  }

  async function requestSearch(params) {
    await throttle();

    const url = new URL(`${baseUrl}/search`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }

    let response;
    try {
      response = await fetchImpl(url.toString(), { headers: { "User-Agent": userAgent } });
    } catch (err) {
      throw new AppError(502, `Nominatim request failed: ${err.message}`);
    }

    if (!response.ok) {
      throw new AppError(502, `Nominatim responded with ${response.status}`);
    }

    return response.json();
  }

  async function geocode(query) {
    const data = await requestSearch({ format: "json", limit: 1, q: query });
    if (!data.length) return null;

    return normalizeResult(data[0]);
  }

  async function searchPlaces(query, limit = 5) {
    const parsedLimit = Number.parseInt(limit, 10);
    const safeLimit =
      Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 10) : 5;
    const data = await requestSearch({
      format: "jsonv2",
      addressdetails: 1,
      layer: "address",
      limit: safeLimit,
      q: query,
    });

    const seen = new Set();
    const results = [];
    for (const raw of data) {
      const place = normalizePlaceResult(raw);
      if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) {
        continue;
      }
      const key = `${place.countryCode}:${place.name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(place);
    }
    return results;
  }

  return { geocode, searchPlaces };
}

// All production callers share one queue so concurrent features cannot each
// make their own one-request-per-second stream against the same public host.
const defaultNominatimAdapter = createNominatimAdapter();

module.exports = {
  createNominatimAdapter,
  defaultNominatimAdapter,
  normalizeResult,
  normalizePlaceResult,
};
