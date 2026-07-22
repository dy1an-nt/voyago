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

// Nominatim's usage policy requires a descriptive User-Agent on every request
// (see application/credentials/API_Keys_info.md) — requests without one get blocked.
function createNominatimAdapter({
  fetchImpl = fetch,
  baseUrl = BASE_URL,
  userAgent = process.env.NOMINATIM_USER_AGENT || DEFAULT_USER_AGENT,
} = {}) {
  async function geocode(query) {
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
