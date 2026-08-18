const test = require("node:test");
const assert = require("node:assert/strict");
const { listForDestination, persistPlace, refresh } = require("./pointOfInterest.service");

test("listForDestination scopes by destination and normalizes decimal fields", async () => {
  let captured;
  const dbPool = {
    async execute(sql, params) {
      captured = { sql, params };
      return [[{
        poiId: 3,
        destinationId: 8,
        name: "Market",
        poiType: "Shop",
        latitude: "48.100000",
        longitude: "11.500000",
        estimatedCost: "12.50",
      }]];
    },
  };

  const result = await listForDestination(8, "Shop", dbPool);
  assert.match(captured.sql, /p\.destination_id = \? AND p\.poi_type = \?/);
  assert.deepEqual(captured.params, [8, "Shop"]);
  assert.equal(result[0].latitude, 48.1);
  assert.equal(result[0].estimatedCost, 12.5);
});

test("persistPlace inserts a new point and its subtype", async () => {
  const calls = [];
  const dbPool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("SELECT poi_id")) return [[]];
      if (sql.includes("INSERT INTO PointOfInterest")) return [{ insertId: 44 }];
      if (sql.includes("INSERT IGNORE INTO FoodStop")) return [{ affectedRows: 1 }];
      throw new Error(`unexpected query: ${sql}`);
    },
  };

  const poiId = await persistPlace({
    name: "Cafe Central",
    poiType: "Food Stop",
    description: "catering.cafe",
    address: "1 Main Street",
    latitude: 48.2,
    longitude: 16.3,
  }, 9, dbPool);

  assert.equal(poiId, 44);
  assert.equal(calls.some((call) => call.sql.includes("INSERT IGNORE INTO FoodStop")), true);
});

test("refresh falls back to seeded places when the provider is unavailable", async () => {
  const dbPool = {
    async execute(sql) {
      if (sql.includes("FROM Destination")) return [[{ destinationId: 2, latitude: "40", longitude: "-73" }]];
      if (sql.includes("FROM PointOfInterest p")) return [[{ poiId: 1, name: "Seeded Museum", latitude: "40.1", longitude: "-73.1", estimatedCost: null }]];
      throw new Error(`unexpected query: ${sql}`);
    },
  };

  const result = await refresh(2, "Attraction", 10, {
    dbPool,
    resultCache: new Map(),
    placesAdapter: { searchNearbyPlaces: async () => { throw new Error("provider down"); } },
  });

  assert.equal(result.source, "cache");
  assert.equal(result.results[0].name, "Seeded Museum");
});

test("refresh does not hide destination cache write failures", async () => {
  let destinationReads = 0;
  const dbPool = {
    async execute(sql) {
      if (sql.includes("FROM Destination")) {
        destinationReads += 1;
        return [[{ destinationId: 2, latitude: "40", longitude: "-73" }]];
      }
      if (sql.includes("SELECT poi_id")) return [[]];
      if (sql.includes("INSERT INTO PointOfInterest")) throw new Error("database unavailable");
      throw new Error(`unexpected query: ${sql}`);
    },
  };

  await assert.rejects(() => refresh(2, "Attraction", 10, {
    dbPool,
    resultCache: new Map(),
    placesAdapter: {
      searchNearbyPlaces: async () => [{ name: "Museum", poiType: "Attraction", latitude: 40.1, longitude: -73.1 }],
    },
  }), /database unavailable/);
  assert.equal(destinationReads, 1);
});
