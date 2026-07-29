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
