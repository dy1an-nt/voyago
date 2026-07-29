const AppError = require("../utils/AppError");

const DEFAULT_HOST = "api.geoapify.com";

function createGeoapifyAdapter({
  apiKey = process.env.GEOCODING_API_KEY,
  apiHost = process.env.GEOCODING_API_HOST || DEFAULT_HOST,
  fetchImpl = global.fetch,
} = {}) {
  async function geocode(query) {
    if (!apiKey) throw new AppError(500, "GEOCODING_API_KEY is not configured");

    const host = String(apiHost).replace(/^https?:\/\//, "").replace(/\/$/, "");
    const url = new URL(`https://${host}/v1/geocode/search`);
    url.searchParams.set("text", String(query || "").trim());
    url.searchParams.set("filter", "countrycode:us");
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1");
    url.searchParams.set("apiKey", apiKey);

    let response;
    try {
      response = await fetchImpl(url);
    } catch (error) {
      throw new AppError(502, "The location service could not be reached");
    }
    if (!response.ok) {
      throw new AppError(response.status === 401 || response.status === 403 ? 502 : response.status,
        "The location service rejected the address lookup");
    }

    const body = await response.json();
    const result = body.results?.[0];
    if (!result || !Number.isFinite(Number(result.lat)) || !Number.isFinite(Number(result.lon))) return null;
    if (String(result.country_code || "").toLowerCase() !== "us") return null;
    return {
      latitude: Number(result.lat),
      longitude: Number(result.lon),
      formattedAddress: result.formatted || null,
      source: "geoapify",
    };
  }

  return { geocode };
}

module.exports = { createGeoapifyAdapter };
