const test = require("node:test");
const assert = require("node:assert/strict");
const AppError = require("../utils/AppError");
const budgetService = require("./budget.service");
const {
  getRecommendations,
  extractJsonArray,
  normalizeRecommendation,
  getBudgetDetail,
  UNAVAILABLE_RESPONSE,
} = require("./recommendation.service");

const trip = { name: "Lisbon Getaway", startDate: "2026-09-01", endDate: "2026-09-07" };

function fakeDeps({ strategy, destinations = [], interests = [], budget = null }) {
  return {
    strategy,
    listDestinations: async () => destinations,
    listInterests: async () => interests,
    getBudget: async () => budget,
  };
}

test("extractJsonArray parses a bare JSON array", () => {
  const items = extractJsonArray('[{"title":"a","description":"b","estimatedCost":1}]');
  assert.equal(items.length, 1);
});

test("extractJsonArray strips a ```json fence", () => {
  const items = extractJsonArray('```json\n[{"title":"a","description":"b","estimatedCost":1}]\n```');
  assert.equal(items.length, 1);
});

test("extractJsonArray returns null for malformed text", () => {
  assert.equal(extractJsonArray("not json"), null);
  assert.equal(extractJsonArray(null), null);
});

test("normalizeRecommendation rejects missing fields and negative cost", () => {
  assert.equal(normalizeRecommendation({ title: "a" }, "USD"), null);
  assert.equal(normalizeRecommendation({ title: "a", description: "b", estimatedCost: -5 }, "USD"), null);
});

test("normalizeRecommendation rounds cost and tags aiGenerated", () => {
  const result = normalizeRecommendation(
    { title: " Museum tour ", description: " nice ", estimatedCost: 12.3456 },
    "USD"
  );
  assert.deepEqual(result, {
    title: "Museum tour",
    description: "nice",
    estimatedCost: 12.35,
    currency: "USD",
    aiGenerated: true,
  });
});

test("getRecommendations returns parsed, capped recommendations on success", async () => {
  const items = Array.from({ length: 8 }, (_, i) => ({
    title: `Activity ${i}`,
    description: "desc",
    estimatedCost: 10,
  }));
  const strategy = { generate: async () => ({ text: JSON.stringify(items), model: "gemini-2.5-flash" }) };

  const result = await getRecommendations(1, trip, fakeDeps({ strategy }));

  assert.equal(result.recommendations.length, 5);
  assert.equal(result.model, "gemini-2.5-flash");
  assert.equal(result.disclaimer, "AI-generated");
  assert.equal(result.recommendations[0].aiGenerated, true);
});

test("getRecommendations uses the budget currency when present", async () => {
  const strategy = {
    generate: async (prompt) => {
      assert.match(prompt, /EUR/);
      return {
        text: JSON.stringify([{ title: "a", description: "b", estimatedCost: 20 }]),
        model: "gemini-2.5-flash",
      };
    },
  };
  const budget = { budgetCeiling: 500, currencyCode: "EUR", remaining: 300 };

  const result = await getRecommendations(1, trip, fakeDeps({ strategy, budget }));

  assert.equal(result.recommendations[0].currency, "EUR");
});

test("getRecommendations safe-fails when the strategy throws", async () => {
  const strategy = { generate: async () => { throw new Error("Gemini responded with 502"); } };

  const result = await getRecommendations(1, trip, fakeDeps({ strategy }));

  assert.deepEqual(result, UNAVAILABLE_RESPONSE);
});

test("getRecommendations safe-fails on unparseable model output", async () => {
  const strategy = { generate: async () => ({ text: "not json", model: "gemini-2.5-flash" }) };

  const result = await getRecommendations(1, trip, fakeDeps({ strategy }));

  assert.deepEqual(result, UNAVAILABLE_RESPONSE);
});

test("getRecommendations safe-fails when every item fails validation", async () => {
  const strategy = {
    generate: async () => ({ text: JSON.stringify([{ title: "a" }]), model: "gemini-2.5-flash" }),
  };

  const result = await getRecommendations(1, trip, fakeDeps({ strategy }));

  assert.deepEqual(result, UNAVAILABLE_RESPONSE);
});

test("getBudgetDetail returns the detail row (including remaining) when a budget exists", async (t) => {
  const original = budgetService.getDetail;
  budgetService.getDetail = async () => ({
    budgetId: 1,
    tripId: 1,
    budgetCeiling: 500,
    currencyCode: "EUR",
    spent: 200,
    remaining: 300,
  });
  t.after(() => {
    budgetService.getDetail = original;
  });

  const result = await getBudgetDetail(1);

  assert.equal(result.remaining, 300);
});

test("getBudgetDetail swallows the 404 for a trip with no budget yet into null", async (t) => {
  const original = budgetService.getDetail;
  budgetService.getDetail = async () => {
    throw new AppError(404, "Budget not found for this trip");
  };
  t.after(() => {
    budgetService.getDetail = original;
  });

  assert.equal(await getBudgetDetail(1), null);
});

// Regression test for a bug where the default `getBudget` wiring pointed at
// budgetService.getByTripId (raw row, no `remaining`), producing "Remaining
// budget: undefined ..." in every prompt. This exercises the real default
// (no getBudget override) with only budgetService.getDetail stubbed, so it
// fails again if the wiring regresses.
test("getRecommendations' real budget wiring never puts literal 'undefined' in the prompt", async (t) => {
  const original = budgetService.getDetail;
  budgetService.getDetail = async () => ({
    budgetId: 1,
    tripId: 1,
    budgetCeiling: 500,
    currencyCode: "EUR",
    spent: 200,
    remaining: 300,
  });
  t.after(() => {
    budgetService.getDetail = original;
  });

  let capturedPrompt;
  const strategy = {
    generate: async (prompt) => {
      capturedPrompt = prompt;
      return {
        text: JSON.stringify([{ title: "a", description: "b", estimatedCost: 20 }]),
        model: "gemini-2.5-flash",
      };
    },
  };

  await getRecommendations(1, trip, {
    strategy,
    listDestinations: async () => [],
    listInterests: async () => [],
    // getBudget intentionally not overridden - exercises the production default.
  });

  assert.doesNotMatch(capturedPrompt, /undefined/);
  assert.match(capturedPrompt, /Remaining budget: 300 EUR/);
});
