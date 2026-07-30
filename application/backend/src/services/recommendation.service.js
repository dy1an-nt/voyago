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

Treat traveler interests as occasional highlights, not the theme of every activity. Each listed special interest may influence at most one activity suggestion across the entire itinerary. All other activity slots must be varied destination-specific sightseeing, cultural landmarks, museums, neighborhoods, gardens, markets, or local experiences unrelated to those interests. Meals do not count toward this one-activity limit.

Return ONLY a JSON array with exactly ${slots.length} objects, one for every required slot below:
${slots.map((s) => `- Day ${s.dayNumber}, ${s.period}, ${s.type}`).join("\n")}

Each object must contain: "dayNumber" (integer), "period" (Morning/Afternoon/Evening), "type" (activity/meal/accommodation), "title", "description" (one brief useful sentence), "estimatedCost" (plain number).
Write every title as a complete, specific mini-plan—not a category label. Use this structure: ACTION VERB + REAL PROPER PLACE NAME + CONCRETE EXPERIENCE.
Every attraction, venue, restaurant, neighborhood, tour, and other proper name must be a real place physically located in ${destinationList}. Never reuse a place from another city or country. If uncertain that a named business exists in the requested destination, choose a well-established destination landmark or venue instead of inventing one.
Every activity title must include the official name of a real attraction, venue, landmark, neighborhood, park, market, museum, cruise, or tour in the destination. It must say exactly what the traveler does there. Follow destination-neutral structures such as "Ascend [real landmark name] for [specific view or experience]," "Explore [real neighborhood name] to [specific purpose]," or "Cruise [real river or harbor name] for [specific experience]." Replace every bracketed phrase with a real destination-specific name; never include brackets in the response. Never output vague titles such as "City Exploration," "Cultural Experience," "Local Landmark Visit," "Historic Neighborhood Tour," or "Museum Experience."
Every meal title must name a real restaurant, cafe, food hall, market, cruise, or dining venue and the concrete dining experience. Follow structures such as "Taste [specific local dish] at [real restaurant name]" or "Enjoy [specific cuisine] aboard [real cruise name]." Replace every bracketed phrase with verified destination-specific details; never include brackets in the response. Its description must name at least one particular dish or cuisine to try there. Never output vague titles such as "Local Breakfast," "Popular Restaurant," "Traditional Dining Experience," "River Cruise Lunch," or "Dinner in ${destinationList}."
Titles must be useful without reading their descriptions. Do not begin any title with Morning, Afternoon, Evening, Local, Popular, Traditional, Cultural, Historic, or Scenic.
Do not repeat a place, restaurant, activity, or substantially similar experience anywhere in the itinerary. Vary the activity categories across the trip—for example, do not suggest multiple museum visits, multiple walking tours, or multiple shopping/market visits under different names. Keep travel geographically practical within each day.
All estimated costs must be realistic per-traveler amounts in ${currency}. Do not suggest free activities or use an estimatedCost of 0 unless the remaining budget is genuinely too small to support a paid activity after reasonable meal costs.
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
  const generalActivities = [
    ["Historic landmark visit", "Explore a signature landmark and learn about the destination's history."],
    ["Museum and cultural collection", "Visit a notable museum featuring local art, history, or traditions."],
    ["Neighborhood discovery walk", "Explore distinctive streets, architecture, and independent local shops."],
    ["Garden or scenic viewpoint", "Enjoy a well-known green space or panoramic view of the destination."],
    ["Local market visit", "Browse a popular market and discover regional crafts and everyday culture."],
  ];
  let activityIndex = 0;
  return expectedSlots(dayCount).map((slot) => {
    if (slot.type === "accommodation") return { ...slot, title: "Check in to accommodation", description: "Settle in, unpack, and rest after the arrival flight.", estimatedCost: 0, currency, aiGenerated: false };
    if (slot.type === "meal") return { ...slot, title: `Local ${mealNames[slot.period]} in ${destination}`, description: `Enjoy a well-rated local ${mealNames[slot.period]} near the day's activities.`, estimatedCost: slot.period === "Evening" ? 35 : 22, currency, aiGenerated: false };
    activityIndex += 1;
    if (interests.length && activityIndex === 1) {
      return { ...slot, title: `${interest} experience in ${destination}`, description: `Enjoy a destination-specific experience with time set aside for ${interest}.`, estimatedCost: 25, currency, aiGenerated: false };
    }
    const [title, description] = generalActivities[(activityIndex - 3 + generalActivities.length) % generalActivities.length];
    return { ...slot, title: `${title} in ${destination}`, description, estimatedCost: 25, currency, aiGenerated: false };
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

function buildReplacementPrompt({ trip, destinations, interests, budget, slot, exclude = [] }) {
  const destination = destinations.map((item) => `${item.city}, ${item.countryName}`).join("; ") || trip.name;
  const interestList = interests.map((item) => item.keyword).join(", ") || "general sightseeing";
  const kind = slot.type === "meal" ? "restaurant or meal" : "activity";
  const maximumCost = slot.type === "meal" ? 250 : 500;
  return `Suggest exactly 8 realistic alternatives for a ${kind} in ${destination} on Day ${slot.dayNumber} during the ${slot.period}.
Trip dates: ${trip.startDate} through ${trip.endDate}. Interests: ${interestList}. Remaining budget: ${budget?.remaining ?? "not specified"} ${budget?.currencyCode ?? DEFAULT_CURRENCY}.
Do not suggest any of these existing or removed plans: ${exclude.join("; ") || "none"}.
Return ONLY a JSON array. Each object must contain "title", "description" (one brief useful sentence), and "estimatedCost" (the realistic cost for one traveler as a plain non-negative number in ${budget?.currencyCode ?? DEFAULT_CURRENCY}, never above ${maximumCost}). Do not suggest a free activity or use estimatedCost 0 unless the remaining budget is genuinely insufficient for paid choices after reasonable meal costs. Use real destination-specific places and make all eight choices distinct.`;
}

function fallbackReplacementCandidates({ destinations, budget, slot, exclude = [] }) {
  const destination = destinations[0]?.city || "the destination";
  const currency = budget?.currencyCode ?? DEFAULT_CURRENCY;
  const base = slot.type === "meal"
    ? [
      ["Popular local restaurant", `Try a well-rated local specialty in ${destination}.`, 28],
      ["Neighborhood food market", `Sample several regional dishes at a busy ${destination} market.`, 22],
      ["Traditional dining experience", `Enjoy a classic meal in a locally loved ${destination} neighborhood.`, 38],
      ["Casual local cafe", `Relax over a seasonal dish at a popular ${destination} cafe.`, 18],
      ["Regional tasting menu", `Taste a curated selection of regional flavors in ${destination}.`, 55],
      ["Family-run neighborhood eatery", `Enjoy homestyle cooking at an independent local restaurant.`, 26],
      ["Street-food experience", `Try several well-known quick bites from local vendors.`, 16],
      ["Scenic dinner venue", `Dine at a well-reviewed venue with an atmospheric setting.`, 45],
    ]
    : [
      [`${destination} landmark visit`, `Explore a signature landmark and its surrounding neighborhood.`, 25],
      [`Guided ${destination} walking tour`, `Discover local history and architecture with a compact guided route.`, 32],
      [`${destination} museum experience`, `Visit a well-known museum focused on the destination's culture.`, 24],
      [`${destination} garden visit`, `Take a relaxed walk through a notable garden or green space.`, 14],
      [`Local arts district`, `Explore galleries, public art, and independent shops in a creative neighborhood.`, 12],
      [`Panoramic viewpoint`, `See the destination from a popular scenic overlook.`, 10],
      [`Cultural workshop`, `Join a hands-on introduction to a local craft or tradition.`, 40],
      [`Historic neighborhood tour`, `Explore preserved streets and learn about the area's history.`, 20],
    ];
  return base.filter(([title]) => !exclude.some((value) => value.toLowerCase() === title.toLowerCase())).slice(0, 8).map(([title, description, estimatedCost]) => ({ ...slot, title, description, estimatedCost, currency, aiGenerated: false }));
}

async function getReplacementCandidates(tripId, trip, slot, exclude = [], deps = {}) {
  const strategy = deps.strategy ?? createGeminiStrategy();
  const [destinations, interests, budget] = await Promise.all([
    (deps.listDestinations ?? tripDestinationService.listForTrip)(tripId),
    (deps.listInterests ?? tripInterestService.listForTrip)(tripId),
    (deps.getBudget ?? getBudgetDetail)(tripId),
  ]);
  const context = { trip, destinations, interests, budget, slot, exclude };
  try {
    const result = await strategy.generate(buildReplacementPrompt(context));
    const raw = extractJsonArray(result.text) || [];
    const currency = budget?.currencyCode ?? DEFAULT_CURRENCY;
    const maximumCost = slot.type === "meal" ? 250 : 500;
    const candidates = raw.slice(0, 8)
      .map((item) => normalizeRecommendation({ ...item, ...slot }, currency))
      .filter((item) => item && item.estimatedCost <= maximumCost);
    if (candidates.length === 8) return { candidates, model: result.model, disclaimer: "AI-generated; prices are estimates" };
  } catch {}
  return { candidates: fallbackReplacementCandidates(context), model: "VoyaGo fallback", disclaimer: "Estimated suggestions" };
}

module.exports = { getRecommendations, getReplacementCandidates, buildReplacementPrompt, fallbackReplacementCandidates, buildPrompt, extractJsonArray, normalizeRecommendation, validateSchedule, fallbackRecommendations, expectedSlots, tripDays, dateOnly, getBudgetDetail, UNAVAILABLE_RESPONSE };
