const test = require("node:test");
const assert = require("node:assert/strict");
const { buildItineraryItems, dateAfter, ITINERARY, EXPENSES } = require("./seedDemo");
const { parseItineraryItemFields } = require("../src/utils/validators");

test("dateAfter crosses month and year boundaries", () => {
  assert.equal(dateAfter(1, new Date("2026-12-31T00:00:00Z")), "2027-01-01");
  assert.equal(dateAfter(0, new Date("2027-02-28T00:00:00Z")), "2027-02-28");
});

test("demo itinerary items pass the API's own validation", () => {
  for (const item of buildItineraryItems("2027-02-27", 3)) {
    assert.doesNotThrow(() => parseItineraryItemFields(item));
  }
});

test("demo items are dated from the trip start and carry a parseable cost", () => {
  const items = buildItineraryItems("2027-02-27", 3);
  assert.equal(items[0].startDatetime, "2027-02-27 18:00:00");
  assert.equal(items.at(-1).startDatetime, "2027-03-03 09:00:00");
  assert.doesNotMatch(items[0].description, /Estimated cost/);
  assert.match(items[1].description, / Estimated cost: \$14\.00\.$/);
});

test("itinerary names are unique, since expenses are matched to items by name", () => {
  const names = ITINERARY.map((entry) => entry[4]);
  assert.equal(new Set(names).size, names.length);
  assert.ok(EXPENSES.every(([index]) => ITINERARY[index]));
});
