const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateAdvisories, overlapsNorthernSummer, warningKey, getForTrip, setWarningStatus } = require("./tripAdvisory.service");

const trip = (startDate, endDate) => ({ startDate, endDate });
const destination = (countryName) => [{ countryName }];
const interests = (...keywords) => keywords.map((keyword) => ({ keyword }));

test("Colombia produces a sourced yellow-fever requirement", () => {
  const result = evaluateAdvisories({ trip: trip("2026-08-01", "2026-08-08"), destinations: destination("Colombia"), interests: [] });
  assert.equal(result.vaccinationRequirements.length, 1);
  assert.match(result.vaccinationRequirements[0].name, /Yellow fever/);
  assert.match(result.vaccinationRequirements[0].sourceUrl, /cdc\.gov/);
});

test("a destination without a matched requirement hides vaccination", () => {
  const result = evaluateAdvisories({ trip: trip("2026-08-01", "2026-08-08"), destinations: destination("Japan"), interests: [] });
  assert.deepEqual(result.vaccinationRequirements, []);
});

test("Saudi Arabia Hajj interest produces a meningococcal requirement", () => {
  const result = evaluateAdvisories({ trip: trip("2026-05-01", "2026-05-08"), destinations: destination("Saudi Arabia"), interests: interests("Hajj pilgrimage") });
  assert.equal(result.vaccinationRequirements.length, 1);
  assert.match(result.vaccinationRequirements[0].name, /Meningococcal/);
  assert.match(result.vaccinationRequirements[0].sourceUrl, /moh\.gov\.sa/);
});

test("ordinary Saudi Arabia tourism does not show the Hajj vaccine rule", () => {
  const result = evaluateAdvisories({ trip: trip("2026-05-01", "2026-05-08"), destinations: destination("Saudi Arabia"), interests: interests("museums") });
  assert.deepEqual(result.vaccinationRequirements, []);
});

test("summer Italy hiking produces a heat warning", () => {
  const result = evaluateAdvisories({ trip: trip("2026-07-01", "2026-07-08"), destinations: destination("Italy"), interests: interests("hiking") });
  assert.equal(result.activityWarnings.length, 1);
  assert.equal(result.activityWarnings[0].severity, "High");
  assert.match(result.activityWarnings[0].sourceUrl, /salute\.gov\.it/);
});

test("Italy without a risky interest does not show an activity warning", () => {
  const result = evaluateAdvisories({ trip: trip("2026-07-01", "2026-07-08"), destinations: destination("Italy"), interests: interests("museums") });
  assert.deepEqual(result.activityWarnings, []);
});

test("Italy hiking outside summer does not show the heat warning", () => {
  const result = evaluateAdvisories({ trip: trip("2026-12-01", "2026-12-08"), destinations: destination("Italy"), interests: interests("hiking") });
  assert.deepEqual(result.activityWarnings, []);
});

test("Japan hiking in peak heatstroke season produces a sourced warning", () => {
  const result = evaluateAdvisories({ trip: trip("2026-08-01", "2026-08-08"), destinations: destination("Japan"), interests: interests("hiking") });
  assert.equal(result.activityWarnings.length, 1);
  assert.match(result.activityWarnings[0].sourceUrl, /mhlw\.go\.jp/);
});

test("Japan hiking outside peak heatstroke season does not show that warning", () => {
  const result = evaluateAdvisories({ trip: trip("2026-04-01", "2026-04-08"), destinations: destination("Japan"), interests: interests("hiking") });
  assert.deepEqual(result.activityWarnings, []);
});

test("Japan cycling in August produces a heatstroke warning without hiking", () => {
  const result = evaluateAdvisories({ trip: trip("2026-08-01", "2026-08-08"), destinations: destination("Japan"), interests: interests("cycling") });
  assert.equal(result.activityWarnings.length, 1);
  assert.equal(result.activityWarnings[0].interest, "cycling");
});

test("summer overlap accepts MySQL Date objects", () => {
  assert.equal(overlapsNorthernSummer(new Date("2026-06-01T00:00:00Z"), new Date("2026-06-08T00:00:00Z")), true);
});

test("warningKey is stable for the same generated warning", () => {
  const warning = { sourceUrl: "https://example.com", title: "Heat", interest: "Hiking" };
  assert.equal(warningKey(warning), warningKey({ ...warning }));
  assert.match(warningKey(warning), /^[a-f0-9]{64}$/);
});

test("getForTrip decorates warnings with the traveler state", async () => {
  const dbPool = {
    async execute() {
      const key = warningKey({ sourceUrl: ITALY_HEAT_FOR_TEST, title: "Extreme-heat risk for outdoor activity", interest: "hiking" });
      return [[{ warningKey: key, status: "Ignored", updatedAt: "2026-08-18" }]];
    },
  };
  const result = await getForTrip(4, trip("2026-07-01", "2026-07-08"), {
    travelerId: 9,
    dbPool,
    listDestinations: async () => destination("Italy"),
    listInterests: async () => interests("hiking"),
  });
  assert.equal(result.activityWarnings[0].status, "Ignored");
});

const ITALY_HEAT_FOR_TEST = "https://www.salute.gov.it/new/it/tema/ondate-di-calore/";

test("setWarningStatus persists only a warning generated for the trip", async () => {
  const writes = [];
  const dbPool = {
    async execute(sql, params) {
      if (sql.includes("FROM TravelerActivityWarningState")) return [[]];
      if (sql.includes("INSERT INTO TravelerActivityWarningState")) {
        writes.push(params);
        return [{ affectedRows: 1 }];
      }
      throw new Error(`unexpected query: ${sql}`);
    },
  };
  const warning = evaluateAdvisories({
    trip: trip("2026-07-01", "2026-07-08"),
    destinations: destination("Italy"),
    interests: interests("hiking"),
  }).activityWarnings[0];
  await setWarningStatus(4, 9, warningKey(warning), "Resolved", trip("2026-07-01", "2026-07-08"), {
    dbPool,
    listDestinations: async () => destination("Italy"),
    listInterests: async () => interests("hiking"),
  });
  assert.deepEqual(writes[0], [9, 4, warningKey(warning), "Resolved"]);
});
