const test = require("node:test");
const assert = require("node:assert/strict");
const { expectedSlots, tripDays, buildPrompt, normalizeRecommendation, validateSchedule, getRecommendations } = require("./recommendation.service");

const trip = { name: "Lisbon", startDate: "2026-09-01", endDate: "2026-09-04" };
const deps = (items) => ({
  strategy: { generate: async () => ({ text: JSON.stringify(items), model: "test-model" }) },
  listDestinations: async () => [{ city: "Lisbon", countryName: "Portugal" }],
  listInterests: async () => [{ keyword: "food" }],
  getBudget: async () => ({ remaining: 800, currencyCode: "EUR" }),
});
const itemFor = (slot) => ({ ...slot, title: `${slot.period} ${slot.type}`, description: "A destination-specific suggestion.", estimatedCost: 20 });

test("tripDays counts inclusive dates", () => assert.equal(tripDays("2026-09-01", "2026-09-04"), 4));
test("tripDays accepts MySQL Date objects", () => assert.equal(tripDays(new Date("2026-09-01T00:00:00Z"), new Date("2026-09-04T00:00:00Z")), 4));
test("first day contains evening check-in and meal only", () => assert.deepEqual(expectedSlots(4).filter((s) => s.dayNumber === 1), [
  { dayNumber: 1, period: "Evening", type: "accommodation" },
  { dayNumber: 1, period: "Evening", type: "meal" },
]));
test("normal days contain three activities and three meals", () => {
  const day = expectedSlots(4).filter((s) => s.dayNumber === 2);
  assert.equal(day.filter((s) => s.type === "activity").length, 3);
  assert.equal(day.filter((s) => s.type === "meal").length, 3);
});
test("last day contains morning and afternoon only", () => {
  const day = expectedSlots(4).filter((s) => s.dayNumber === 4);
  assert.equal(day.length, 4);
  assert.equal(day.some((s) => s.period === "Evening"), false);
});
test("prompt lists the exact schedule contract and destination", () => {
  const prompt = buildPrompt({ trip, destinations: [{ city: "Lisbon", countryName: "Portugal" }], interests: [], budget: { remaining: 800, currencyCode: "EUR" } });
  assert.match(prompt, /exactly 18 objects/);
  assert.match(prompt, /Lisbon, Portugal/);
  assert.match(prompt, /Day 1, Evening, accommodation/);
});
test("normalizes structured recommendation and price", () => {
  assert.deepEqual(normalizeRecommendation({ dayNumber: 2, period: "morning", type: "meal", title: " Cafe ", description: " Breakfast ", estimatedCost: 12.345 }, "EUR"), {
    dayNumber: 2, period: "Morning", type: "meal", title: "Cafe", description: "Breakfast", estimatedCost: 12.35, currency: "EUR", aiGenerated: true,
  });
});
test("schedule validator rejects missing slots", () => assert.equal(validateSchedule(expectedSlots(4).slice(1), 4), false));
test("getRecommendations accepts only a complete valid schedule", async () => {
  const result = await getRecommendations(1, trip, deps(expectedSlots(4).map(itemFor)));
  assert.equal(result.available, true);
  assert.equal(result.recommendations.length, 18);
  assert.equal(result.recommendations[0].currency, "EUR");
});
test("getRecommendations repairs a structurally incomplete model response with a complete fallback", async () => {
  const result = await getRecommendations(1, trip, deps(expectedSlots(4).slice(0, 5).map(itemFor)));
  assert.equal(result.available, true);
  assert.equal(result.recommendations.length, 18);
  assert.equal(validateSchedule(result.recommendations, 4), true);
});
test("getRecommendations provides a complete schedule when the provider fails", async () => {
  const failing = deps([]); failing.strategy.generate = async () => { throw new Error("offline"); };
  const result = await getRecommendations(1, trip, failing);
  assert.equal(result.available, true);
  assert.equal(result.recommendations.length, 18);
});
