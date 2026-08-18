const test = require("node:test");
const assert = require("node:assert/strict");
const { assertPoiForTrip, distanceKm, estimateTravelTimeMinutes, createTravelSegment } = require("./itinerary.service");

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

test("distanceKm and travel estimates reflect the selected mode", () => {
  const from = { latitude: 48.8566, longitude: 2.3522 };
  const to = { latitude: 48.8584, longitude: 2.2945 };
  assert.ok(distanceKm(from, to) > 4);
  assert.ok(estimateTravelTimeMinutes(from, to, "Walking") > estimateTravelTimeMinutes(from, to, "Car"));
  assert.ok(estimateTravelTimeMinutes(from, to, "Plane") >= 120);
});

test("createTravelSegment stores a transportation item between two itinerary stops", async () => {
  const rows = [
    { itineraryItemId: 11, name: "Museum", dayNumber: 2, destinationId: 5, endDatetime: "2026-09-10 10:00:00", latitude: "48.8606", longitude: "2.3376" },
    { itineraryItemId: 12, name: "Tower", dayNumber: 2, destinationId: 5, endDatetime: "2026-09-10 12:00:00", latitude: "48.8584", longitude: "2.2945" },
  ];
  const inserted = [];
  const result = await createTravelSegment(7, 11, 12, "Walking", {
    dbPool: { execute: async (sql, params) => [[rows.find((row) => row.itineraryItemId === params[1])]] },
    insert: async (conn, tripId, item) => {
      assert.equal(conn, null);
      assert.equal(tripId, 7);
      inserted.push(item);
      return 99;
    },
    getById: async () => ({ itineraryItemId: 99, ...inserted[0] }),
  });

  assert.equal(result.itemType, "Transportation");
  assert.equal(result.name, "Walking");
  assert.equal(result.startDatetime, "2026-09-10 10:00:00");
  assert.ok(result.endDatetime > result.startDatetime);
  assert.ok(result.travelTimeMinutes > 0);
});

test("createTravelSegment rejects cross-day travel segments", async () => {
  const rows = [
    { itineraryItemId: 1, name: "One", dayNumber: 1, latitude: 1, longitude: 1 },
    { itineraryItemId: 2, name: "Two", dayNumber: 2, latitude: 2, longitude: 2 },
  ];
  await assert.rejects(() => createTravelSegment(4, 1, 2, "Car", {
    dbPool: { execute: async (sql, params) => [[rows.find((row) => row.itineraryItemId === params[1])]] },
  }), /same day/);
});
