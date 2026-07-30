const test = require("node:test");
const assert = require("node:assert/strict");
const { expectedSlots, tripDays, buildPrompt, buildReplacementPrompt, normalizeRecommendation, validateSchedule, getRecommendations, getReplacementCandidates } = require("./recommendation.service");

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
  assert.match(prompt, /Do not suggest free activities/);
  assert.match(prompt, /Every activity title must include the official name of a real attraction/);
  assert.match(prompt, /ACTION VERB \+ REAL PROPER PLACE NAME \+ CONCRETE EXPERIENCE/);
  assert.match(prompt, /Every meal title must name a real restaurant/);
  assert.match(prompt, /Every attraction, venue, restaurant, neighborhood, tour, and other proper name must be a real place physically located in Lisbon, Portugal/);
  assert.match(prompt, /Taste \[specific local dish\] at \[real restaurant name\]/);
  assert.doesNotMatch(prompt, /Tokyo|Kanda Matsuya|Arc de Triomphe|Amsterdam/);
  assert.match(prompt, /Titles must be useful without reading their descriptions/);
  assert.match(prompt, /Do not repeat a place, restaurant, activity, or substantially similar experience/);
  assert.match(prompt, /do not suggest multiple museum visits/);
});
test("prompt limits each special interest to one activity suggestion", () => {
  const prompt = buildPrompt({ trip, destinations: [{ city: "Lisbon", countryName: "Portugal" }], interests: [{ keyword: "hiking" }], budget: { remaining: 800, currencyCode: "EUR" } });
  assert.match(prompt, /Each listed special interest may influence at most one activity suggestion/);
  assert.match(prompt, /Meals do not count toward this one-activity limit/);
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
  const interestActivities = result.recommendations.filter((item) => item.type === "activity" && /food/i.test(`${item.title} ${item.description}`));
  assert.equal(interestActivities.length, 1);
});

test("replacement prompt requests eight distinct alternatives for the original slot", () => {
  const prompt = buildReplacementPrompt({
    trip,
    destinations: [{ city: "Lisbon", countryName: "Portugal" }],
    interests: [{ keyword: "food" }],
    budget: { remaining: 800, currencyCode: "EUR" },
    slot: { dayNumber: 2, period: "Afternoon", type: "meal" },
    exclude: ["Old Cafe"],
  });
  assert.match(prompt, /exactly 8/);
  assert.match(prompt, /Day 2 during the Afternoon/);
  assert.match(prompt, /Old Cafe/);
  assert.match(prompt, /Do not suggest a free activity/);
});

test("getReplacementCandidates normalizes eight model choices to the requested slot", async () => {
  const choices = Array.from({ length: 8 }, (_, index) => ({ title: `Choice ${index + 1}`, description: `Option ${index + 1}.`, estimatedCost: 10 * (index + 1) }));
  const result = await getReplacementCandidates(1, trip, { dayNumber: 3, period: "Evening", type: "activity" }, ["Old tour"], deps(choices));
  assert.equal(result.candidates.length, 8);
  assert.ok(result.candidates.every((item) => item.dayNumber === 3 && item.period === "Evening" && item.type === "activity" && item.currency === "EUR"));
});

test("getReplacementCandidates never exposes an implausibly expensive model candidate", async () => {
  const choices = Array.from({ length: 8 }, (_, index) => ({ title: `Choice ${index + 1}`, description: `Option ${index + 1}.`, estimatedCost: index === 0 ? 4000 : 20 }));
  const result = await getReplacementCandidates(1, trip, { dayNumber: 2, period: "Morning", type: "activity" }, [], deps(choices));
  assert.equal(result.candidates.length, 8);
  assert.ok(result.candidates.every((item) => item.estimatedCost <= 500));
  assert.equal(result.model, "VoyaGo fallback");
});
