const tripDestinationService = require("./tripDestination.service");
const tripInterestService = require("./tripInterest.service");
const budgetService = require("./budget.service");
const { createGeminiStrategy } = require("./recommendationStrategies/gemini.strategy");

const MAX_RECOMMENDATIONS = 5;
const DEFAULT_CURRENCY = "USD";

// Contract: this endpoint never 500s. Any failure downstream of ownership
// checks (AI provider down, malformed model output, DB hiccup) degrades to
// this shape instead.
const UNAVAILABLE_RESPONSE = {
  recommendations: [],
  available: false,
  message: "Recommendations are unavailable right now",
};

function buildPrompt({ trip, destinations, interests, budget }) {
  const destinationList =
    destinations.map((d) => `${d.city}, ${d.countryName}`).join("; ") || "unspecified";
  const interestList = interests.map((i) => i.keyword).join(", ") || "general sightseeing";
  const budgetLine = budget
    ? `Remaining budget: ${budget.remaining} ${budget.currencyCode} (ceiling ${budget.budgetCeiling}).`
    : "No budget has been set.";
  const currency = budget?.currencyCode ?? DEFAULT_CURRENCY;

  return `You are a travel planning assistant. Suggest up to ${MAX_RECOMMENDATIONS} activities for this trip.
Trip: "${trip.name}", ${trip.startDate ?? "unspecified"} to ${trip.endDate ?? "unspecified"}.
Destinations: ${destinationList}.
Traveler interests: ${interestList}.
${budgetLine}

Respond with ONLY a JSON array (no markdown, no commentary). Each item must have:
- "title": short activity name (string)
- "description": one or two sentence description (string)
- "estimatedCost": a plain number in ${currency}, no currency symbol

Example: [{"title":"Sunset harbor cruise","description":"A two-hour boat tour along the coastline.","estimatedCost":45}]`;
}

// Model output isn't guaranteed to be bare JSON; strip a ```json fence if present.
function extractJsonArray(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;

  try {
    const parsed = JSON.parse(candidate.trim());
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function normalizeRecommendation(item, currency) {
  if (!item || typeof item.title !== "string" || !item.title.trim()) return null;
  if (typeof item.description !== "string" || !item.description.trim()) return null;

  const estimatedCost = Number(item.estimatedCost);
  if (!Number.isFinite(estimatedCost) || estimatedCost < 0) return null;

  return {
    title: item.title.trim(),
    description: item.description.trim(),
    estimatedCost: Math.round(estimatedCost * 100) / 100,
    currency,
    aiGenerated: true,
  };
}

// getByTripId returns the raw row (no `remaining`); getDetail computes it but
// throws a 404 when the trip has no budget yet. Swallow that 404 into null so
// the caller sees "no budget set" instead of failing the whole recommendation.
async function getBudgetDetail(tripId) {
  try {
    return await budgetService.getDetail(tripId);
  } catch {
    return null;
  }
}

async function getRecommendations(tripId, trip, deps = {}) {
  const {
    strategy = createGeminiStrategy(),
    listDestinations = tripDestinationService.listForTrip,
    listInterests = tripInterestService.listForTrip,
    getBudget = getBudgetDetail,
  } = deps;

  try {
    const [destinations, interests, budget] = await Promise.all([
      listDestinations(tripId),
      listInterests(tripId),
      getBudget(tripId),
    ]);

    const currency = budget?.currencyCode ?? DEFAULT_CURRENCY;
    const prompt = buildPrompt({ trip, destinations, interests, budget });

    const result = await strategy.generate(prompt);
    const rawItems = extractJsonArray(result.text);
    if (!rawItems) {
      return UNAVAILABLE_RESPONSE;
    }

    const recommendations = rawItems
      .map((item) => normalizeRecommendation(item, currency))
      .filter(Boolean)
      .slice(0, MAX_RECOMMENDATIONS);

    if (recommendations.length === 0) {
      return UNAVAILABLE_RESPONSE;
    }

    return { recommendations, model: result.model, disclaimer: "AI-generated" };
  } catch {
    return UNAVAILABLE_RESPONSE;
  }
}

module.exports = {
  getRecommendations,
  buildPrompt,
  extractJsonArray,
  normalizeRecommendation,
  getBudgetDetail,
  UNAVAILABLE_RESPONSE,
};
