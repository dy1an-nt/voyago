const test = require("node:test");
const assert = require("node:assert/strict");
const { notifyDestinationReadiness } = require("./trip.service");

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
