const AppError = require("../utils/AppError");

const DEFAULT_HOST = "api.geoapify.com";
const DEFAULT_MAP_HOST = "maps.geoapify.com";

function createGeoapifyAdapter({
  apiKey = process.env.GEOCODING_API_KEY,
  apiHost = process.env.GEOCODING_API_HOST || DEFAULT_HOST,
  mapHost = process.env.MAP_API_HOST || DEFAULT_MAP_HOST,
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

  async function getStaticMap({ latitude, longitude, zoom, width, height, markers = [] }) {
    if (!apiKey) throw new AppError(500, "GEOCODING_API_KEY is not configured");

    const host = String(mapHost).replace(/^https?:\/\//, "").replace(/\/$/, "");
    const url = new URL(`https://${host}/v1/staticmap`);
    url.searchParams.set("style", "osm-carto");
    url.searchParams.set("width", String(width));
    url.searchParams.set("height", String(height));
    url.searchParams.set("center", `lonlat:${longitude},${latitude}`);
    url.searchParams.set("zoom", String(zoom));
    url.searchParams.set("format", "png");
    url.searchParams.set("apiKey", apiKey);
    if (markers.length > 0) {
      url.searchParams.set(
        "marker",
        markers.map((marker) => `lonlat:${marker.longitude},${marker.latitude};color:#0E6E63;size:medium`).join("|")
      );
    }

    let response;
    try {
      response = await fetchImpl(url);
    } catch (error) {
      throw new AppError(502, "The map service could not be reached");
    }
    if (!response.ok) {
      throw new AppError(502, `The map service responded with ${response.status}`);
    }

    const contentType = response.headers?.get?.("content-type") || "";
    if (!contentType.toLowerCase().startsWith("image/png")) {
      throw new AppError(502, "The map service returned an invalid image");
    }
    return Buffer.from(await response.arrayBuffer());
  }

  async function searchNearbyPlaces({ latitude, longitude, categories, radius = 10000, limit = 20 }) {
    if (!apiKey) throw new AppError(500, "GEOCODING_API_KEY is not configured");

    const host = String(apiHost).replace(/^https?:\/\//, "").replace(/\/$/, "");
    const url = new URL(`https://${host}/v2/places`);
    url.searchParams.set("categories", categories.join(","));
    url.searchParams.set("filter", `circle:${longitude},${latitude},${radius}`);
    url.searchParams.set("bias", `proximity:${longitude},${latitude}`);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("lang", "en");
    url.searchParams.set("apiKey", apiKey);

    let response;
    try {
      response = await fetchImpl(url);
    } catch (error) {
      throw new AppError(502, "The places service could not be reached");
    }
    if (!response.ok) {
      throw new AppError(502, `The places service responded with ${response.status}`);
    }

    const body = await response.json();
    return (body.features || []).map((feature) => {
      const properties = feature.properties || {};
      const featureCategories = Array.isArray(properties.categories) ? properties.categories : [];
      const poiType = featureCategories.some((value) => value.startsWith("catering"))
        ? "Food Stop"
        : featureCategories.some((value) => value.startsWith("accommodation"))
          ? "Accommodation"
          : featureCategories.some((value) => value.startsWith("commercial"))
            ? "Shop"
            : featureCategories.some((value) => value.startsWith("tourism") || value.startsWith("entertainment"))
              ? "Attraction"
              : "Other";
      const coordinates = feature.geometry?.coordinates || [];
      return {
        providerPlaceId: properties.place_id || null,
        name: properties.name || properties.address_line1 || null,
        poiType,
        description: featureCategories.slice(0, 5).join(", ") || null,
        address: properties.formatted || properties.address_line2 || null,
        latitude: Number(coordinates[1]),
        longitude: Number(coordinates[0]),
      };
    }).filter((place) => place.name && Number.isFinite(place.latitude) && Number.isFinite(place.longitude));
  }

  return { geocode, getStaticMap, searchNearbyPlaces };
}

module.exports = { createGeoapifyAdapter };
