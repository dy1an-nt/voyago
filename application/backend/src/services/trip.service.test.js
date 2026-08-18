const test = require("node:test");
const assert = require("node:assert/strict");
const {
  deriveLifecycleStatus,
  notifyDestinationReadiness,
  reconcileLifecycleStatus,
  updateStatus,
} = require("./trip.service");

function fakeDbPool(destinationRow = { city: "Tokyo", countryId: 10 }) {
  return {
    async execute() {
      return [destinationRow ? [destinationRow] : []];
    },
  };
}

test("notifyDestinationReadiness sends an Advisory Change notification for a level 2+ advisory", async () => {
  const notifications = [];
  await notifyDestinationReadiness(1, 5, 99, {
    dbPool: fakeDbPool(),
    getSafetyAdvisories: async () => [
      { advisoryLevel: 2, advisoryTitle: "Exercise Increased Caution", description: "Petty crime is common." },
    ],
    getHealthRequirements: async () => [],
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].notificationType, "Advisory Change");
  assert.match(notifications[0].title, /Tokyo/);
  assert.match(notifications[0].message, /Exercise Increased Caution/);
});

test("notifyDestinationReadiness ignores a level 1 advisory (not notable)", async () => {
  const notifications = [];
  await notifyDestinationReadiness(1, 5, 99, {
    dbPool: fakeDbPool(),
    getSafetyAdvisories: async () => [{ advisoryLevel: 1, advisoryTitle: "Exercise Normal Precautions", description: "..." }],
    getHealthRequirements: async () => [],
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.equal(notifications.length, 0);
});

test("notifyDestinationReadiness sends one Health Reminder listing every required item", async () => {
  const notifications = [];
  await notifyDestinationReadiness(1, 5, 99, {
    dbPool: fakeDbPool(),
    getSafetyAdvisories: async () => [],
    getHealthRequirements: async () => [
      { requirementName: "Yellow Fever", isRequired: true },
      { requirementName: "Malaria prophylaxis", isRequired: true },
      { requirementName: "Routine vaccines", isRequired: false },
    ],
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].notificationType, "Health Reminder");
  assert.match(notifications[0].message, /Yellow Fever/);
  assert.match(notifications[0].message, /Malaria prophylaxis/);
  assert.doesNotMatch(notifications[0].message, /Routine vaccines/);
});

test("notifyDestinationReadiness sends nothing when there's no notable advisory or required health item", async () => {
  const notifications = [];
  await notifyDestinationReadiness(1, 5, 99, {
    dbPool: fakeDbPool(),
    getSafetyAdvisories: async () => [],
    getHealthRequirements: async () => [{ requirementName: "Routine vaccines", isRequired: false }],
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.equal(notifications.length, 0);
});

test("notifyDestinationReadiness does nothing when the destination can't be found", async () => {
  const notifications = [];
  await notifyDestinationReadiness(1, 5, 99, {
    dbPool: fakeDbPool(null),
    getSafetyAdvisories: async () => {
      throw new Error("should not be called");
    },
    getHealthRequirements: async () => {
      throw new Error("should not be called");
    },
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.equal(notifications.length, 0);
});

test("notifyDestinationReadiness truncates an overlong advisory into the notification's column limits", async () => {
  const notifications = [];
  const longDescription = "x".repeat(2000);
  await notifyDestinationReadiness(1, 5, 99, {
    dbPool: fakeDbPool(),
    getSafetyAdvisories: async () => [
      { advisoryLevel: 3, advisoryTitle: "Do Not Travel", description: longDescription },
    ],
    getHealthRequirements: async () => [],
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.ok(notifications[0].title.length <= 150);
  assert.ok(notifications[0].message.length <= 1000);
});

test("notifyDestinationReadiness swallows lookup failures instead of throwing", async () => {
  await assert.doesNotReject(() =>
    notifyDestinationReadiness(1, 5, 99, {
      dbPool: {
        async execute() {
          throw new Error("connection lost");
        },
      },
      notifyQuietly: async () => {},
    })
  );
});

test("deriveLifecycleStatus keeps a future trip in its traveler-selected pre-trip state", () => {
  const planning = deriveLifecycleStatus(
    { statusId: 1, startDate: "2026-09-10", endDate: "2026-09-15" },
    new Date("2026-08-17T12:00:00Z")
  );
  const upcoming = deriveLifecycleStatus(
    { statusId: 2, startDate: "2026-09-10", endDate: "2026-09-15" },
    new Date("2026-08-17T12:00:00Z")
  );

  assert.deepEqual(planning, { statusId: 1, status: "Planning" });
  assert.deepEqual(upcoming, { statusId: 2, status: "Upcoming" });
});

test("deriveLifecycleStatus reports In Progress throughout the inclusive trip dates", () => {
  const trip = { statusId: 1, startDate: "2026-08-17", endDate: "2026-08-20" };

  assert.deepEqual(deriveLifecycleStatus(trip, new Date("2026-08-17T00:00:00Z")), {
    statusId: 3,
    status: "In Progress",
  });
  assert.deepEqual(deriveLifecycleStatus(trip, new Date("2026-08-20T23:59:59Z")), {
    statusId: 3,
    status: "In Progress",
  });
});

test("deriveLifecycleStatus reports Completed after the trip end date", () => {
  const lifecycle = deriveLifecycleStatus(
    { statusId: 3, startDate: "2026-08-10", endDate: "2026-08-16" },
    new Date("2026-08-17T12:00:00Z")
  );

  assert.deepEqual(lifecycle, { statusId: 4, status: "Completed" });
});

test("deriveLifecycleStatus makes a rescheduled advanced trip Upcoming", () => {
  const lifecycle = deriveLifecycleStatus(
    { statusId: 4, startDate: "2026-09-10", endDate: "2026-09-15" },
    new Date("2026-08-17T12:00:00Z")
  );

  assert.deepEqual(lifecycle, { statusId: 2, status: "Upcoming" });
});

test("deriveLifecycleStatus falls back to Planning when dates and status are unavailable", () => {
  const lifecycle = deriveLifecycleStatus(
    { statusId: null, startDate: null, endDate: null },
    new Date("2026-08-17T12:00:00Z")
  );

  assert.deepEqual(lifecycle, { statusId: 1, status: "Planning" });
});

test("reconcileLifecycleStatus persists and announces a date-driven transition", async () => {
  const updates = [];
  const notifications = [];
  const trip = {
    tripId: 7,
    name: "Lisbon Trip",
    statusId: 1,
    status: "Planning",
    startDate: "2026-08-17",
    endDate: "2026-08-20",
  };

  const result = await reconcileLifecycleStatus(3, trip, {
    now: new Date("2026-08-17T12:00:00Z"),
    dbPool: {
      async execute(sql, params) {
        updates.push({ sql, params });
        return [{ affectedRows: 1 }];
      },
    },
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.equal(result.statusId, 3);
  assert.equal(result.status, "In Progress");
  assert.equal(updates.length, 1);
  assert.match(updates[0].sql, /trip_status_id = \?/);
  assert.deepEqual(updates[0].params, [3, 3, 7, 1]);
  assert.deepEqual(notifications, [
    {
      travelerId: 3,
      tripId: 7,
      notificationType: "Trip Status",
      title: "Lisbon Trip is now In Progress",
      message: "The status of your trip changed to In Progress.",
    },
  ]);
});

test("reconcileLifecycleStatus does not rewrite or notify an already-current trip", async () => {
  let updateCalled = false;
  let notifyCalled = false;
  const result = await reconcileLifecycleStatus(
    3,
    {
      tripId: 7,
      name: "Lisbon Trip",
      statusId: 3,
      status: "In Progress",
      startDate: "2026-08-17",
      endDate: "2026-08-20",
    },
    {
      now: new Date("2026-08-18T12:00:00Z"),
      dbPool: { async execute() { updateCalled = true; } },
      notifyQuietly: async () => { notifyCalled = true; },
    }
  );

  assert.equal(result.status, "In Progress");
  assert.equal(updateCalled, false);
  assert.equal(notifyCalled, false);
});

test("reconcileLifecycleStatus lets only the winning concurrent read notify", async () => {
  const notifications = [];
  const result = await reconcileLifecycleStatus(
    3,
    {
      tripId: 7,
      name: "Lisbon Trip",
      statusId: 1,
      status: "Planning",
      startDate: "2026-08-17",
      endDate: "2026-08-20",
    },
    {
      now: new Date("2026-08-17T12:00:00Z"),
      dbPool: { async execute() { return [{ affectedRows: 0 }]; } },
      notifyQuietly: async (payload) => notifications.push(payload),
    }
  );

  assert.equal(result.status, "In Progress");
  assert.equal(notifications.length, 0);
});

test("updateStatus permits the pre-trip Planning to Upcoming transition and notifies once", async () => {
  const updates = [];
  const notifications = [];
  const currentTrip = {
    tripId: 8,
    name: "Kyoto Trip",
    statusId: 1,
    status: "Planning",
    startDate: "2026-09-10",
    endDate: "2026-09-15",
  };
  const result = await updateStatus(4, 8, 2, {
    now: new Date("2026-08-17T12:00:00Z"),
    dbPool: {
      async execute(sql, params) {
        if (sql.includes("FROM TripStatus")) return [[{ trip_status_id: 2, status: "Upcoming" }]];
        updates.push(params);
        return [{ affectedRows: 1 }];
      },
    },
    getById: async () => currentTrip,
    assertGroupConsensus: async () => true,
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.deepEqual(updates, [[2, 4, 8]]);
  assert.equal(result.status, "Upcoming");
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].title, "Kyoto Trip is now Upcoming");
});

test("updateStatus blocks a group trip from advancing without consensus", async () => {
  const currentTrip = {
    tripId: 8,
    name: "Kyoto Trip",
    statusId: 1,
    status: "Planning",
    startDate: "2026-09-10",
    endDate: "2026-09-15",
  };
  await assert.rejects(() => updateStatus(4, 8, 2, {
    now: new Date("2026-08-17T12:00:00Z"),
    dbPool: { execute: async () => [[{ trip_status_id: 2, status: "Upcoming" }]] },
    getById: async () => currentTrip,
    assertGroupConsensus: async () => { throw new (require("../utils/AppError"))(409, "Every group member must approve"); },
  }), /Every group member must approve/);
});

test("updateStatus ignores a manual status that conflicts with the trip dates", async () => {
  let updateCalled = false;
  let notifyCalled = false;
  const currentTrip = {
    tripId: 8,
    name: "Kyoto Trip",
    statusId: 3,
    status: "In Progress",
    startDate: "2026-08-17",
    endDate: "2026-08-20",
  };
  const result = await updateStatus(4, 8, 1, {
    now: new Date("2026-08-18T12:00:00Z"),
    dbPool: {
      async execute(sql) {
        if (sql.includes("FROM TripStatus")) return [[{ trip_status_id: 1, status: "Planning" }]];
        updateCalled = true;
      },
    },
    getById: async () => currentTrip,
    notifyQuietly: async () => { notifyCalled = true; },
  });

  assert.equal(result.status, "In Progress");
  assert.equal(updateCalled, false);
  assert.equal(notifyCalled, false);
});

test("updateStatus cannot force a future Planning trip into an active state", async () => {
  let updateCalled = false;
  let notifyCalled = false;
  const currentTrip = {
    tripId: 8,
    name: "Kyoto Trip",
    statusId: 1,
    status: "Planning",
    startDate: "2026-09-10",
    endDate: "2026-09-15",
  };
  const result = await updateStatus(4, 8, 3, {
    now: new Date("2026-08-17T12:00:00Z"),
    dbPool: {
      async execute(sql) {
        if (sql.includes("FROM TripStatus")) return [[{ trip_status_id: 3, status: "In Progress" }]];
        updateCalled = true;
      },
    },
    getById: async () => currentTrip,
    notifyQuietly: async () => { notifyCalled = true; },
  });

  assert.equal(result.status, "Planning");
  assert.equal(updateCalled, false);
  assert.equal(notifyCalled, false);
});
