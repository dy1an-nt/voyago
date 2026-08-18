const test = require("node:test");
const assert = require("node:assert/strict");
const { getReadinessByName, searchLive } = require("./destination.service");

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

test("getReadinessByName keeps seeded readiness data when the exchange-rate key is missing", async () => {
  const safetyAdvisories = [{ safetyAdvisoryId: 4, advisoryTitle: "Exercise normal precautions" }];
  const healthRequirements = [{ healthRequirementId: 8, requirementName: "Routine vaccines", isRequired: 1 }];

  const result = await getReadinessByName("Tokyo", {
    dbPool: fakeDbPool({ destinationRow: fakeDestinationRow(), safetyAdvisories, healthRequirements }),
    nominatimAdapter: fakeNominatimAdapter(),
    exchangeRateAdapter: {
      async getRates() {
        throw new Error("EXCHANGE_RATE_API_KEY is not configured");
      },
    },
  });

  assert.deepEqual(result.coordinates, { latitude: 35.6895, longitude: 139.6917, source: "db" });
  assert.equal(result.currency, null);
  assert.deepEqual(result.safetyAdvisories, safetyAdvisories);
  assert.deepEqual(result.healthRequirements, [{ ...healthRequirements[0], isRequired: true }]);
});

test("getReadinessByName degrades only currency when the exchange-rate provider fails", async () => {
  const result = await getReadinessByName("Tokyo", {
    dbPool: fakeDbPool({ destinationRow: fakeDestinationRow() }),
    nominatimAdapter: fakeNominatimAdapter(),
    exchangeRateAdapter: {
      async getRates() {
        throw new Error("ExchangeRate-API responded with 503");
      },
    },
  });

  assert.equal(result.currency, null);
  assert.deepEqual(result.safetyAdvisories, []);
  assert.deepEqual(result.healthRequirements, []);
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

test("searchLive caches normalized provider results", async () => {
  const places = [
    { name: "Paris", countryCode: "FR", latitude: 48.8566, longitude: 2.3522 },
    { name: "Lyon", countryCode: "FR", latitude: 45.764, longitude: 4.8357 },
  ];
  const cached = [];
  const result = await searchLive("France", {
    dbPool: {},
    limit: 7,
    cache: new Map(),
    nominatimAdapter: {
      async searchPlaces(query, limit) {
        assert.equal(query, "France");
        assert.equal(limit, 7);
        return places;
      },
    },
    async upsertDestination(item) {
      cached.push(item);
      return { destinationId: cached.length, name: item.name, countryCode: item.countryCode };
    },
  });

  assert.deepEqual(cached, places);
  assert.equal(result.source, "live");
  assert.deepEqual(result.results.map((item) => item.name), ["Paris", "Lyon"]);
});

test("searchLive deduplicates cache rows returned for repeated provider matches", async () => {
  const result = await searchLive("Paris", {
    dbPool: {},
    cache: new Map(),
    nominatimAdapter: { searchPlaces: async () => [{ name: "Paris" }, { name: "Paris" }] },
    upsertDestination: async () => ({ destinationId: 5, name: "Paris" }),
  });

  assert.equal(result.results.length, 1);
});

test("searchLive falls back to seeded database results when Nominatim fails", async () => {
  const dbPool = {
    async execute(sql, params) {
      assert.match(sql, /FROM Destination/);
      assert.deepEqual(params, ["Paris", "Paris", "Paris", "Paris", "Paris", "Paris"]);
      return [[destinationRowForSearch()]];
    },
  };
  const result = await searchLive("Paris", {
    dbPool,
    cache: new Map(),
    nominatimAdapter: {
      async searchPlaces() {
        throw new Error("provider unavailable");
      },
    },
  });

  assert.equal(result.source, "cache");
  assert.deepEqual(result.results, [destinationRowForSearch()]);
});

test("searchLive does not hide destination cache write failures as provider failures", async () => {
  await assert.rejects(
    () => searchLive("Paris", {
      dbPool: {},
      cache: new Map(),
      nominatimAdapter: {
        async searchPlaces() {
          return [{ name: "Paris", countryCode: "FR" }];
        },
      },
      async upsertDestination() {
        throw new Error("database unavailable");
      },
    }),
    /database unavailable/
  );
});

test("searchLive reuses a normalized query cache without repeating the provider request", async () => {
  const cache = new Map();
  let providerCalls = 0;
  let upsertCalls = 0;
  const deps = {
    dbPool: {},
    cache,
    now: () => 1000,
    nominatimAdapter: {
      async searchPlaces() {
        providerCalls += 1;
        return [{ name: "Utrecht", countryCode: "NL" }];
      },
    },
    async upsertDestination(item) {
      upsertCalls += 1;
      return { destinationId: 12, name: item.name, countryCode: item.countryCode };
    },
  };

  const first = await searchLive(" Utrecht ", deps);
  const second = await searchLive("utrecht", deps);

  assert.equal(first.source, "live");
  assert.equal(second.source, "cache");
  assert.deepEqual(second.results, first.results);
  assert.equal(providerCalls, 1);
  assert.equal(upsertCalls, 1);
});

test("searchLive refreshes an expired query cache entry", async () => {
  const cache = new Map([
    ["5:paris", { results: [{ destinationId: 1, name: "Old Paris" }], savedAt: 1000 }],
  ]);
  let providerCalls = 0;
  const result = await searchLive("Paris", {
    dbPool: {},
    cache,
    cacheTtlMs: 100,
    now: () => 1200,
    nominatimAdapter: {
      async searchPlaces() {
        providerCalls += 1;
        return [{ name: "Paris", countryCode: "FR" }];
      },
    },
    async upsertDestination(item) {
      return { destinationId: 5, name: item.name, countryCode: item.countryCode };
    },
  });

  assert.equal(result.source, "live");
  assert.equal(providerCalls, 1);
  assert.equal(result.results[0].name, "Paris");
});

function destinationRowForSearch() {
  return {
    destinationId: 5,
    name: "Paris",
    locationName: "Eiffel Tower",
    latitude: "48.858400",
    longitude: "2.294500",
    countryName: "France",
    countryCode: "FR",
  };
}
