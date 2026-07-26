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
  // Nominatim's usage policy caps requests at 1/sec. Every geocode() call is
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

  async function geocode(query) {
    await throttle();

    const url = `${baseUrl}/search?format=json&limit=1&q=${encodeURIComponent(query)}`;

    let response;
    try {
      response = await fetchImpl(url, { headers: { "User-Agent": userAgent } });
    } catch (err) {
      throw new AppError(502, `Nominatim request failed: ${err.message}`);
    }

    if (!response.ok) {
      throw new AppError(502, `Nominatim responded with ${response.status}`);
    }

    const data = await response.json();
    if (!data.length) return null;

    return normalizeResult(data[0]);
  }

  return { geocode };
}

module.exports = { createNominatimAdapter, normalizeResult };
