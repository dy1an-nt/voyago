const tripDestinationService = require("./tripDestination.service");
const tripInterestService = require("./tripInterest.service");
const budgetService = require("./budget.service");
const { createGeminiStrategy } = require("./recommendationStrategies/gemini.strategy");

const PERIODS = ["Morning", "Afternoon", "Evening"];
const DEFAULT_CURRENCY = "USD";
const UNAVAILABLE_RESPONSE = { recommendations: [], available: false, message: "Recommendations are unavailable right now" };

function dateOnly(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const match = String(value || "").match(/^\d{4}-\d{2}-\d{2}/);
  return match?.[0] || null;
}

function tripDays(startDate, endDate) {
  const start = new Date(`${dateOnly(startDate)}T00:00:00Z`);
  const end = new Date(`${dateOnly(endDate)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  return Math.floor((end - start) / 86400000) + 1;
}

function expectedSlots(dayCount) {
  if (dayCount < 1) return [];
  const slots = [
    { dayNumber: 1, period: "Evening", type: "accommodation" },
    { dayNumber: 1, period: "Evening", type: "meal" },
  ];
  for (let day = 2; day <= dayCount; day += 1) {
    const periods = day === dayCount ? ["Morning", "Afternoon"] : PERIODS;
    for (const period of periods) {
      slots.push({ dayNumber: day, period, type: "activity" });
      slots.push({ dayNumber: day, period, type: "meal" });
    }
  }
  return slots;
}

function buildPrompt({ trip, destinations, interests, budget }) {
  const destinationList = destinations.map((d) => `${d.city}, ${d.countryName}`).join("; ") || "unspecified";
  const interestList = interests.map((i) => i.keyword).join(", ") || "general sightseeing";
  const currency = budget?.currencyCode ?? DEFAULT_CURRENCY;
  const days = tripDays(trip.startDate, trip.endDate);
  const slots = expectedSlots(days);
  return `Create a realistic ${days}-day itinerary for ${destinationList}, from ${trip.startDate} through ${trip.endDate}.
Traveler interests: ${interestList}. Budget: ${budget?.remaining ?? "not specified"} ${currency} remaining.

Return ONLY a JSON array with exactly ${slots.length} objects, one for every required slot below:
${slots.map((s) => `- Day ${s.dayNumber}, ${s.period}, ${s.type}`).join("\n")}

Each object must contain: "dayNumber" (integer), "period" (Morning/Afternoon/Evening), "type" (activity/meal/accommodation), "title", "description" (one brief useful sentence), "estimatedCost" (plain number).
Use real destination-specific attractions, neighborhoods, dishes, and restaurants when confident. Keep travel geographically practical within each day. Do not repeat places.
Day 1 represents a long arrival flight: include only an Evening accommodation check-in and an Evening meal. The check-in must be generic; do not name or price an accommodation.
The final day represents the return flight: no Evening entries.`;
}

function extractJsonArray(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  try { const parsed = JSON.parse((fenced ? fenced[1] : text).trim()); return Array.isArray(parsed) ? parsed : null; } catch { return null; }
}

function normalizeRecommendation(item, currency) {
  if (!item || !Number.isInteger(Number(item.dayNumber))) return null;
  const period = PERIODS.find((value) => value.toLowerCase() === String(item.period).toLowerCase());
  const rawType = String(item.type || "").toLowerCase();
  const type = ["meal", "food", "food stop", "restaurant", "breakfast", "lunch", "dinner"].includes(rawType)
    ? "meal"
    : ["accommodation", "hotel", "check-in", "check in"].includes(rawType)
      ? "accommodation"
      : ["activity", "attraction", "sightseeing", "shop", "tour"].includes(rawType) ? "activity" : rawType;
  if (!period || !["activity", "meal", "accommodation"].includes(type)) return null;
  if (typeof item.title !== "string" || !item.title.trim() || typeof item.description !== "string" || !item.description.trim()) return null;
  const estimatedCost = Number(item.estimatedCost);
  if (!Number.isFinite(estimatedCost) || estimatedCost < 0) return null;
  return { dayNumber: Number(item.dayNumber), period, type, title: item.title.trim(), description: item.description.trim(), estimatedCost: Math.round(estimatedCost * 100) / 100, currency, aiGenerated: true };
}

function validateSchedule(items, dayCount) {
  const expected = expectedSlots(dayCount).map((s) => `${s.dayNumber}|${s.period}|${s.type}`).sort();
  const actual = items.map((s) => `${s.dayNumber}|${s.period}|${s.type}`).sort();
  return expected.length === actual.length && expected.every((slot, index) => slot === actual[index]);
}

function fallbackRecommendations({ trip, destinations, interests, budget }) {
  const dayCount = tripDays(trip.startDate, trip.endDate);
  const destination = destinations[0]?.city || trip.name?.replace(/\s+Trip$/i, "") || "your destination";
  const interest = interests[0]?.keyword || "local culture";
  const currency = budget?.currencyCode ?? DEFAULT_CURRENCY;
  const mealNames = { Morning: "breakfast", Afternoon: "lunch", Evening: "dinner" };
  return expectedSlots(dayCount).map((slot) => {
    if (slot.type === "accommodation") return { ...slot, title: "Check in to accommodation", description: "Settle in, unpack, and rest after the arrival flight.", estimatedCost: 0, currency, aiGenerated: false };
    if (slot.type === "meal") return { ...slot, title: `Local ${mealNames[slot.period]} in ${destination}`, description: `Enjoy a well-rated local ${mealNames[slot.period]} near the day's activities.`, estimatedCost: slot.period === "Evening" ? 35 : 22, currency, aiGenerated: false };
    return { ...slot, title: `${slot.period} ${interest} experience in ${destination}`, description: `Explore a popular ${destination} area with time set aside for ${interest}.`, estimatedCost: 25, currency, aiGenerated: false };
  });
}

async function getBudgetDetail(tripId) { try { return await budgetService.getDetail(tripId); } catch { return null; } }

async function getRecommendations(tripId, trip, deps = {}) {
  const strategy = deps.strategy ?? createGeminiStrategy();
  let destinations = [];
  let interests = [];
  let budget = null;
  try {
    [destinations, interests, budget] = await Promise.all([
      (deps.listDestinations ?? tripDestinationService.listForTrip)(tripId),
      (deps.listInterests ?? tripInterestService.listForTrip)(tripId),
      (deps.getBudget ?? getBudgetDetail)(tripId),
    ]);
    const dayCount = tripDays(trip.startDate, trip.endDate);
    if (!dayCount) return UNAVAILABLE_RESPONSE;
    const currency = budget?.currencyCode ?? DEFAULT_CURRENCY;
    const result = await strategy.generate(buildPrompt({ trip, destinations, interests, budget }));
    const raw = extractJsonArray(result.text);
    if (!raw) return { recommendations: fallbackRecommendations({ trip, destinations, interests, budget }), available: true, model: "VoyaGo fallback", disclaimer: "Estimated suggestions" };
    const recommendations = raw.map((item) => normalizeRecommendation(item, currency)).filter(Boolean);
    if (!validateSchedule(recommendations, dayCount)) return { recommendations: fallbackRecommendations({ trip, destinations, interests, budget }), available: true, model: "VoyaGo fallback", disclaimer: "Estimated suggestions" };
    recommendations.sort((a, b) => a.dayNumber - b.dayNumber || PERIODS.indexOf(a.period) - PERIODS.indexOf(b.period) || a.type.localeCompare(b.type));
    return { recommendations, available: true, model: result.model, disclaimer: "AI-generated; prices are estimates" };
  } catch {
    const recommendations = fallbackRecommendations({ trip, destinations, interests, budget });
    return recommendations.length ? { recommendations, available: true, model: "VoyaGo fallback", disclaimer: "Estimated suggestions" } : UNAVAILABLE_RESPONSE;
  }
}

module.exports = { getRecommendations, buildPrompt, extractJsonArray, normalizeRecommendation, validateSchedule, fallbackRecommendations, expectedSlots, tripDays, dateOnly, getBudgetDetail, UNAVAILABLE_RESPONSE };
