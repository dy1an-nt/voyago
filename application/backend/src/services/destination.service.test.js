const test = require("node:test");
const assert = require("node:assert/strict");
const { getReadinessByName } = require("./destination.service");

function fakeDestinationRow(overrides = {}) {
  return {
    destinationId: 1,
    name: "Tokyo",
    locationName: null,
    latitude: "35.689500",
    longitude: "139.691700",
    countryId: 10,
    countryName: "Japan",
    countryCode: "JP",
    currencyCode: "JPY",
    ...overrides,
  };
}

function fakeDbPool({ destinationRow, safetyAdvisories = [], healthRequirements = [] } = {}) {
  return {
    async execute(sql) {
      if (sql.includes("FROM Destination")) return [destinationRow ? [destinationRow] : []];
      if (sql.includes("FROM SafetyAdvisory")) return [safetyAdvisories];
      if (sql.includes("FROM HealthRequirement")) return [healthRequirements];
      throw new Error(`unexpected query: ${sql}`);
    },
  };
}

function fakeNominatimAdapter(geocodeResult = null) {
  return { geocode: async () => geocodeResult };
}

function fakeExchangeRateAdapter(rates = { JPY: 150 }) {
  return { getRates: async () => ({ rates, fetchedAt: "2026-07-22T00:00:00.000Z" }) };
}

test("getReadinessByName returns null when the destination isn't found", async () => {
  const result = await getReadinessByName("Nowhere", {
    dbPool: fakeDbPool({ destinationRow: null }),
    nominatimAdapter: fakeNominatimAdapter(),
    exchangeRateAdapter: fakeExchangeRateAdapter(),
  });

  assert.equal(result, null);
});

test("getReadinessByName uses stored coordinates and converts currency against the home currency", async () => {
  const result = await getReadinessByName("Tokyo", {
    dbPool: fakeDbPool({ destinationRow: fakeDestinationRow() }),
    nominatimAdapter: fakeNominatimAdapter(),
    exchangeRateAdapter: fakeExchangeRateAdapter({ JPY: 150 }),
    homeCurrencyCode: "USD",
  });

  assert.deepEqual(result.coordinates, { latitude: 35.6895, longitude: 139.6917, source: "db" });
  assert.deepEqual(result.currency, { code: "JPY", homeCurrencyCode: "USD", exchangeRate: 150, fetchedAt: "2026-07-22T00:00:00.000Z" });
});

test("getReadinessByName geocodes on demand when lat/long haven't been backfilled", async () => {
  let geocodeQuery = null;
  const nominatimAdapter = {
    geocode: async (query) => {
      geocodeQuery = query;
      return { latitude: 48.8566, longitude: 2.3522, displayName: "Paris, France", type: "city" };
    },
  };

  const result = await getReadinessByName("Paris", {
    dbPool: fakeDbPool({
      destinationRow: fakeDestinationRow({ name: "Paris", countryName: "France", latitude: null, longitude: null }),
    }),
    nominatimAdapter,
    exchangeRateAdapter: fakeExchangeRateAdapter(),
  });

  assert.equal(geocodeQuery, "Paris, France");
  assert.deepEqual(result.coordinates, { latitude: 48.8566, longitude: 2.3522, source: "geocoded" });
});

test("getReadinessByName skips the exchange rate call when the destination already prices in the home currency", async () => {
  let getRatesCalls = 0;
  const exchangeRateAdapter = {
    getRates: async () => {
      getRatesCalls += 1;
      return { rates: {}, fetchedAt: null };
    },
  };

  const result = await getReadinessByName("Miami", {
    dbPool: fakeDbPool({ destinationRow: fakeDestinationRow({ name: "Miami", currencyCode: "USD" }) }),
    nominatimAdapter: fakeNominatimAdapter(),
    exchangeRateAdapter,
    homeCurrencyCode: "USD",
  });

  assert.equal(getRatesCalls, 0);
  assert.deepEqual(result.currency, { code: "USD", homeCurrencyCode: "USD", exchangeRate: 1, fetchedAt: null });
});

test("getReadinessByName returns empty safety/health arrays until those tables are seeded", async () => {
  const result = await getReadinessByName("Tokyo", {
    dbPool: fakeDbPool({ destinationRow: fakeDestinationRow(), safetyAdvisories: [], healthRequirements: [] }),
    nominatimAdapter: fakeNominatimAdapter(),
    exchangeRateAdapter: fakeExchangeRateAdapter(),
  });

  assert.deepEqual(result.safetyAdvisories, []);
  assert.deepEqual(result.healthRequirements, []);
});

test("getReadinessByName coerces isRequired to a boolean for seeded health requirements", async () => {
  const result = await getReadinessByName("Tokyo", {
    dbPool: fakeDbPool({
      destinationRow: fakeDestinationRow(),
      healthRequirements: [
        { healthRequirementId: 1, requirementName: "Yellow Fever Vaccination", description: null, isRequired: 1, sourceUrl: null, retrievedAt: null },
      ],
    }),
    nominatimAdapter: fakeNominatimAdapter(),
    exchangeRateAdapter: fakeExchangeRateAdapter(),
  });

  assert.equal(result.healthRequirements[0].isRequired, true);
});
