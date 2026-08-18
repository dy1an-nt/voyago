const test = require("node:test");
const assert = require("node:assert/strict");
const { assertPoiForTrip } = require("./itinerary.service");

test("assertPoiForTrip resolves the POI destination from the trip", async () => {
  const dbPool = {
    async execute(sql, params) {
      assert.match(sql, /JOIN TripDestination/);
      assert.deepEqual(params, [14, 3]);
      return [[{ destinationId: 8 }]];
    },
  };

  const result = await assertPoiForTrip(3, { poiId: 14, destinationId: null, name: "Museum" }, dbPool);
  assert.deepEqual(result, { poiId: 14, destinationId: 8, name: "Museum" });
});

test("assertPoiForTrip rejects a POI outside the trip", async () => {
  const dbPool = { execute: async () => [[]] };
  await assert.rejects(() => assertPoiForTrip(3, { poiId: 14 }, dbPool), /must belong to a destination on this trip/);
});

test("assertPoiForTrip rejects a mismatched explicit destination", async () => {
  const dbPool = { execute: async () => [[{ destinationId: 8 }]] };
  await assert.rejects(() => assertPoiForTrip(3, { poiId: 14, destinationId: 9 }, dbPool), /does not belong to destinationId/);
});
