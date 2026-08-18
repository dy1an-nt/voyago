const test = require("node:test");
const assert = require("node:assert/strict");
const { createGeoapifyAdapter } = require("./geoapify.adapter");

test("geocode sends the complete U.S. address and returns coordinates", async () => {
  let requestedUrl;
  const adapter = createGeoapifyAdapter({
    apiKey: "test-key",
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return { ok: true, json: async () => ({ results: [{ lat: 37.2872, lon: -121.95, country_code: "us", formatted: "Campbell, CA 95008" }] }) };
    },
  });
  const result = await adapter.geocode("Campbell, CA, 95008");
  assert.equal(requestedUrl.hostname, "api.geoapify.com");
  assert.equal(requestedUrl.searchParams.get("text"), "Campbell, CA, 95008");
  assert.equal(requestedUrl.searchParams.get("filter"), "countrycode:us");
  assert.equal(requestedUrl.searchParams.get("apiKey"), "test-key");
  assert.deepEqual(result, { latitude: 37.2872, longitude: -121.95, formattedAddress: "Campbell, CA 95008", source: "geoapify" });
});

test("geocode refuses a non-US result", async () => {
  const adapter = createGeoapifyAdapter({
    apiKey: "test-key",
    fetchImpl: async () => ({ ok: true, json: async () => ({ results: [{ lat: 49.95, lon: -125.27, country_code: "ca" }] }) }),
  });
  assert.equal(await adapter.geocode("Campbell, CA, 95008"), null);
});

test("geocode fails clearly when the API key is missing", async () => {
  const adapter = createGeoapifyAdapter({ apiKey: "" });
  await assert.rejects(() => adapter.geocode("Campbell, CA, 95008"), /GEOCODING_API_KEY/);
});

test("getStaticMap hides the key in the backend request and returns a PNG buffer", async () => {
  let requestedUrl;
  const image = Uint8Array.from([137, 80, 78, 71]);
  const adapter = createGeoapifyAdapter({
    apiKey: "private-map-key",
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return {
        ok: true,
        headers: { get: () => "image/png" },
        arrayBuffer: async () => image.buffer,
      };
    },
  });

  const result = await adapter.getStaticMap({
    latitude: 35.6895,
    longitude: 139.6917,
    zoom: 12,
    width: 800,
    height: 450,
    markers: [{ latitude: 35.6762, longitude: 139.6503 }],
  });

  assert.equal(requestedUrl.hostname, "maps.geoapify.com");
  assert.equal(requestedUrl.searchParams.get("center"), "lonlat:139.6917,35.6895");
  assert.equal(requestedUrl.searchParams.get("format"), "png");
  assert.equal(requestedUrl.searchParams.get("apiKey"), "private-map-key");
  assert.match(requestedUrl.searchParams.get("marker"), /lonlat:139\.6503,35\.6762/);
  assert.deepEqual(result, Buffer.from(image));
});

test("getStaticMap maps provider and content failures to 502", async () => {
  const rejected = createGeoapifyAdapter({
    apiKey: "test-key",
    fetchImpl: async () => ({ ok: false, status: 429 }),
  });
  await assert.rejects(() => rejected.getStaticMap({ latitude: 0, longitude: 0, zoom: 2, width: 400, height: 300 }), (err) => err.statusCode === 502);

  const invalid = createGeoapifyAdapter({
    apiKey: "test-key",
    fetchImpl: async () => ({ ok: true, headers: { get: () => "application/json" }, arrayBuffer: async () => new ArrayBuffer(0) }),
  });
  await assert.rejects(() => invalid.getStaticMap({ latitude: 0, longitude: 0, zoom: 2, width: 400, height: 300 }), /invalid image/);
});

test("searchNearbyPlaces requests a bounded circle and normalizes place categories", async () => {
  let requestedUrl;
  const adapter = createGeoapifyAdapter({
    apiKey: "places-key",
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return {
        ok: true,
        json: async () => ({
          features: [{
            geometry: { coordinates: [2.2945, 48.8584] },
            properties: {
              place_id: "eiffel-id",
              name: "Eiffel Tower",
              formatted: "5 Avenue Anatole France, Paris",
              categories: ["tourism.attraction", "heritage"],
            },
          }],
        }),
      };
    },
  });

  const result = await adapter.searchNearbyPlaces({
    latitude: 48.8566,
    longitude: 2.3522,
    categories: ["tourism.attraction", "catering.restaurant"],
    radius: 5000,
    limit: 12,
  });

  assert.equal(requestedUrl.pathname, "/v2/places");
  assert.equal(requestedUrl.searchParams.get("filter"), "circle:2.3522,48.8566,5000");
  assert.equal(requestedUrl.searchParams.get("limit"), "12");
  assert.deepEqual(result, [{
    providerPlaceId: "eiffel-id",
    name: "Eiffel Tower",
    poiType: "Attraction",
    description: "tourism.attraction, heritage",
    address: "5 Avenue Anatole France, Paris",
    latitude: 48.8584,
    longitude: 2.2945,
  }]);
});
