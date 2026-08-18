const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ensureOutstandingReminder,
  listForTrip,
  setCompleted,
} = require("./travelerHealthRequirement.service");

function requirementRow(overrides = {}) {
  return {
    healthRequirementId: 12,
    requirementName: "Yellow fever vaccination",
    description: "Vaccination guidance",
    isRequired: 1,
    sourceUrl: "https://wwwnc.cdc.gov/travel/destinations/traveler/none/colombia",
    retrievedAt: "2026-08-01T00:00:00.000Z",
    countryName: "Colombia",
    travelerHealthRequirementId: null,
    isCompleted: 0,
    completedAt: null,
    ...overrides,
  };
}

test("listForTrip returns source links, completion state, and an outstanding count", async () => {
  const notifications = [];
  const dbPool = {
    async execute(sql) {
      assert.match(sql, /TripDestination/);
      return [[requirementRow()]];
    },
  };

  const result = await listForTrip(3, 7, {
    tripName: "Colombia Trip",
    dbPool,
    hasReminder: async () => false,
    notifyQuietly: async (payload) => notifications.push(payload),
  });

  assert.equal(result.outstandingCount, 1);
  assert.equal(result.results[0].isRequired, true);
  assert.equal(result.results[0].isCompleted, false);
  assert.match(result.results[0].sourceUrl, /cdc\.gov/);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].notificationType, "Health Reminder");
  assert.match(notifications[0].title, /Colombia Trip/);
});

test("listForTrip does not remind when every required item is complete", async () => {
  let reminderLookupCalled = false;
  let notifyCalled = false;
  const result = await listForTrip(3, 7, {
    dbPool: {
      async execute() {
        return [[requirementRow({ isCompleted: 1, completedAt: "2026-08-17T12:00:00.000Z" })]];
      },
    },
    hasReminder: async () => { reminderLookupCalled = true; },
    notifyQuietly: async () => { notifyCalled = true; },
  });

  assert.equal(result.outstandingCount, 0);
  assert.equal(reminderLookupCalled, false);
  assert.equal(notifyCalled, false);
});

test("ensureOutstandingReminder does not duplicate an existing health reminder for the trip", async () => {
  let notifyCalled = false;
  await ensureOutstandingReminder(3, 7, "Colombia Trip", [
    { requirementName: "Yellow fever vaccination", isRequired: true, isCompleted: false },
  ], {
    dbPool: {},
    hasReminder: async () => true,
    notifyQuietly: async () => { notifyCalled = true; },
  });

  assert.equal(notifyCalled, false);
});

test("setCompleted upserts completion only for a requirement on the trip", async () => {
  let completed = false;
  const writes = [];
  const dbPool = {
    async execute(sql, params) {
      if (sql.includes("FROM HealthRequirement")) {
        return [[requirementRow(completed ? {
          travelerHealthRequirementId: 55,
          isCompleted: 1,
          completedAt: "2026-08-17T12:00:00.000Z",
        } : {})]];
      }
      if (sql.includes("INSERT INTO TravelerHealthRequirement")) {
        writes.push(params);
        completed = true;
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };

  const result = await setCompleted(3, 7, 12, true, {
    tripName: "Colombia Trip",
    dbPool,
    hasReminder: async () => false,
    notifyQuietly: async () => {},
  });

  assert.deepEqual(writes, [[3, 7, 12, 1, 1, 1, 1]]);
  assert.equal(result.healthRequirementId, 12);
  assert.equal(result.isCompleted, true);
  assert.equal(result.travelerHealthRequirementId, 55);
});

test("setCompleted rejects a health requirement that is not associated with the trip", async () => {
  let writeCalled = false;
  await assert.rejects(
    () => setCompleted(3, 7, 999, true, {
      dbPool: {
        async execute(sql) {
          if (sql.includes("FROM HealthRequirement")) return [[requirementRow()]];
          writeCalled = true;
        },
      },
    }),
    (error) => error.statusCode === 404 && error.message === "Health requirement not found for this trip"
  );
  assert.equal(writeCalled, false);
});

test("setCompleted clears both the flag and timestamp when an item is reopened", async () => {
  let completed = true;
  const writes = [];
  const dbPool = {
    async execute(sql, params) {
      if (sql.includes("FROM HealthRequirement")) {
        return [[requirementRow({
          travelerHealthRequirementId: 55,
          isCompleted: completed ? 1 : 0,
          completedAt: completed ? "2026-08-17T12:00:00.000Z" : null,
        })]];
      }
      writes.push(params);
      completed = false;
      return [{ affectedRows: 1 }];
    },
  };

  const result = await setCompleted(3, 7, 12, false, {
    dbPool,
    hasReminder: async () => true,
    notifyQuietly: async () => {},
  });

  assert.deepEqual(writes, [[3, 7, 12, 0, 0, 0, 0]]);
  assert.equal(result.isCompleted, false);
  assert.equal(result.completedAt, null);
});
