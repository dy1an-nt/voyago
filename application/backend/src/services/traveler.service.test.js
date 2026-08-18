const test = require("node:test");
const assert = require("node:assert/strict");
const travelerService = require("./traveler.service");
const { parseTravelerProfileFields } = require("../utils/validators");

function travelerRow(overrides = {}) {
  return {
    travelerId: 7,
    name: "Dylan Traveler",
    createdAt: "2026-08-17T12:00:00.000Z",
    email: "dylan@example.com",
    username: "dylan",
    homeCountryId: null,
    homeCurrencyCode: null,
    homeCountryName: null,
    profileId: 9,
    profilePicture: null,
    ...overrides,
  };
}

test("getById includes the home country id needed by an edit form", async () => {
  const dbPool = {
    async execute(sql, params) {
      assert.match(sql, /t\.home_country_id AS homeCountryId/);
      assert.deepEqual(params, [7]);
      return [[travelerRow({ homeCountryId: 1, homeCountryName: "United States" })]];
    },
  };

  const traveler = await travelerService.getById(7, dbPool);
  assert.equal(traveler.homeCountryId, 1);
  assert.equal(traveler.homeCountryName, "United States");
});

test("update validates preferences, writes fields, and returns the refreshed traveler", async () => {
  const calls = [];
  let readCount = 0;
  const dbPool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("FROM Traveler")) {
        readCount += 1;
        return [[
          travelerRow(
            readCount === 2
              ? {
                  name: "Updated Name",
                  email: "updated@example.com",
                  homeCountryId: 1,
                  homeCurrencyCode: "USD",
                  homeCountryName: "United States",
                }
              : {}
          ),
        ]];
      }
      if (sql.includes("FROM Country")) return [[{ country_id: 1 }]];
      if (sql.includes("FROM Currency")) return [[{ currency_code: "USD" }]];
      if (sql.startsWith("UPDATE Traveler")) return [{ affectedRows: 1 }];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };

  const traveler = await travelerService.update(
    7,
    {
      name: "Updated Name",
      email: "updated@example.com",
      homeCountryId: 1,
      homeCurrencyCode: "USD",
    },
    dbPool
  );

  const write = calls.find((call) => call.sql.startsWith("UPDATE Traveler"));
  assert.match(
    write.sql,
    /display_name = \?, email = \?, home_country_id = \?, home_currency_code = \?/
  );
  assert.deepEqual(write.params, ["Updated Name", "updated@example.com", 1, "USD", 7]);
  assert.equal(traveler.homeCountryId, 1);
  assert.equal(traveler.homeCurrencyCode, "USD");
});

test("update permits clearing both optional preferences without lookup queries", async () => {
  const calls = [];
  let readCount = 0;
  const dbPool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("FROM Traveler")) {
        readCount += 1;
        return [[
          travelerRow(
            readCount === 1
              ? {
                  homeCountryId: 1,
                  homeCurrencyCode: "USD",
                  homeCountryName: "United States",
                }
              : {}
          ),
        ]];
      }
      if (sql.startsWith("UPDATE Traveler")) return [{ affectedRows: 1 }];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
  };

  const traveler = await travelerService.update(
    7,
    { homeCountryId: null, homeCurrencyCode: null },
    dbPool
  );
  assert.equal(calls.some((call) => call.sql.includes("FROM Country")), false);
  assert.equal(calls.some((call) => call.sql.includes("FROM Currency")), false);
  assert.equal(traveler.homeCountryId, null);
  assert.equal(traveler.homeCurrencyCode, null);
});

test("update rejects an unknown home country before writing", async () => {
  let writeCalled = false;
  await assert.rejects(
    () =>
      travelerService.update(7, { homeCountryId: 999 }, {
        async execute(sql) {
          if (sql.includes("FROM Traveler")) return [[travelerRow()]];
          if (sql.includes("FROM Country")) return [[]];
          if (sql.startsWith("UPDATE")) writeCalled = true;
          return [{ affectedRows: 1 }];
        },
      }),
    (error) =>
      error.statusCode === 400 &&
      error.message === "homeCountryId does not reference a known country"
  );
  assert.equal(writeCalled, false);
});

test("update rejects an unknown home currency before writing", async () => {
  let writeCalled = false;
  await assert.rejects(
    () =>
      travelerService.update(7, { homeCurrencyCode: "ZZZ" }, {
        async execute(sql) {
          if (sql.includes("FROM Traveler")) return [[travelerRow()]];
          if (sql.includes("FROM Currency")) return [[]];
          if (sql.startsWith("UPDATE")) writeCalled = true;
          return [{ affectedRows: 1 }];
        },
      }),
    (error) =>
      error.statusCode === 400 &&
      error.message === "homeCurrencyCode does not reference a known currency"
  );
  assert.equal(writeCalled, false);
});

test("update maps a duplicate email to conflict", async () => {
  await assert.rejects(
    () =>
      travelerService.update(7, { email: "taken@example.com" }, {
        async execute(sql) {
          if (sql.includes("FROM Traveler")) return [[travelerRow()]];
          const error = new Error("duplicate");
          error.code = "ER_DUP_ENTRY";
          throw error;
        },
      }),
    (error) => error.statusCode === 409 && error.message === "Email is already in use"
  );
});

test("update rejects a patch with no supported fields", async () => {
  let queryCalled = false;
  await assert.rejects(
    () => travelerService.update(7, {}, {
      async execute() {
        queryCalled = true;
      },
    }),
    (error) => error.statusCode === 400 && error.message === "No editable profile fields provided"
  );
  assert.equal(queryCalled, false);
});

test("profile validation normalizes email and currency and accepts null preferences", () => {
  assert.deepEqual(
    parseTravelerProfileFields({
      name: "  Dylan Traveler  ",
      email: "  Dylan@Example.COM ",
      homeCountryId: null,
      homeCurrencyCode: " usd ",
    }),
    {
      name: "Dylan Traveler",
      email: "dylan@example.com",
      homeCountryId: null,
      homeCurrencyCode: "USD",
    }
  );
  assert.deepEqual(parseTravelerProfileFields({ homeCurrencyCode: null }), {
    homeCurrencyCode: null,
  });
});

test("profile validation rejects invalid and oversized identity fields", () => {
  assert.throws(
    () => parseTravelerProfileFields({ name: " " }),
    (error) => error.statusCode === 400 && error.message === "name must be a non-empty string"
  );
  assert.throws(
    () => parseTravelerProfileFields({ name: "x".repeat(46) }),
    (error) => error.statusCode === 400 && error.message === "name must be 45 characters or fewer"
  );
  assert.throws(
    () => parseTravelerProfileFields({ email: "not-an-email" }),
    (error) => error.statusCode === 400 && error.message === "email must be a valid email address"
  );
  assert.throws(
    () => parseTravelerProfileFields({ homeCurrencyCode: "US" }),
    (error) => error.statusCode === 400
  );
});
