const test = require("node:test");
const assert = require("node:assert/strict");
const placeCacheService = require("./placeCache.service");

function place(overrides = {}) {
  return {
    name: "Paris",
    countryName: "France",
    countryCode: "FR",
    latitude: 48.8566,
    longitude: 2.3522,
    displayName: "Paris, Ile-de-France, Metropolitan France, France",
    type: "city",
    ...overrides,
  };
}

function destinationRow(overrides = {}) {
  return {
    destinationId: 5,
    name: "Paris",
    locationName: "Eiffel Tower",
    latitude: "48.856600",
    longitude: "2.352200",
    countryName: "France",
    countryCode: "FR",
    ...overrides,
  };
}

test("upsertDestination resolves the country, upserts coordinates, and returns the cache row", async () => {
  const calls = [];
  const dbPool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("FROM Country")) {
        return [[{ countryId: 3, name: "France", countryCode: "FR" }]];
      }
      if (sql.includes("INSERT INTO Destination")) return [{ affectedRows: 2 }];
      if (sql.includes("FROM Destination")) return [[destinationRow()]];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };

  const result = await placeCacheService.upsertDestination(place(), dbPool);

  const write = calls.find((call) => call.sql.includes("INSERT INTO Destination"));
  assert.match(write.sql, /ON DUPLICATE KEY UPDATE/);
  assert.deepEqual(write.params, [
    3,
    "Paris",
    "Paris, Ile-de-France, Metropolitan France, France",
    48.8566,
    2.3522,
  ]);
  assert.deepEqual(result, destinationRow());
});

test("upsertDestination truncates fields to schema limits", async () => {
  const calls = [];
  const dbPool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("FROM Country")) return [[{ countryId: 3 }]];
      if (sql.includes("INSERT INTO Destination")) return [{ affectedRows: 1 }];
      return [[destinationRow({ name: "x".repeat(100) })]];
    },
  };

  await placeCacheService.upsertDestination(
    place({ name: `  ${"x".repeat(110)}  `, displayName: "y".repeat(120) }),
    dbPool
  );
  const write = calls.find((call) => call.sql.includes("INSERT INTO Destination"));
  assert.equal(write.params[1].length, 100);
  assert.equal(write.params[2].length, 100);
});

test("upsertDestination skips a place whose country is not in the lookup table", async () => {
  let writeCalled = false;
  const result = await placeCacheService.upsertDestination(place({ countryCode: "AQ" }), {
    async execute(sql) {
      if (sql.includes("FROM Country")) return [[]];
      writeCalled = true;
      return [{ affectedRows: 1 }];
    },
  });

  assert.equal(result, null);
  assert.equal(writeCalled, false);
});
