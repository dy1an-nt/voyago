import {
  addTripInterest,
  createDatabaseTrip,
  createItineraryItems,
  createTripBudget,
  deleteDatabaseTrip,
  deleteItineraryItem,
  fetchDestinationSuggestions,
  requestTripRecommendations,
} from "../api/client.js";
import { saveWizardTrip } from "./tripList.js";

function normalize(value) {
  return String(value || "").trim().toLocaleLowerCase();
}

// Matches the backend's /itinerary/bulk cap (1-100 items per request) - long
// trips can generate more recommendations than that in one go.
const BULK_ITEM_LIMIT = 100;

function chunk(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

async function resolveDestinationId(destinationName, savedId) {
  const parsedId = Number(savedId);
  if (Number.isInteger(parsedId) && parsedId > 0) return parsedId;

  const matches = await fetchDestinationSuggestions(destinationName);
  const exact = matches.find((item) => normalize(item.name) === normalize(destinationName));
  if (!exact?.destinationId) {
    throw new Error("Please return to Destination and select a database suggestion.");
  }
  sessionStorage.setItem("voyagoDestinationId", String(exact.destinationId));
  return exact.destinationId;
}

function parseDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function dateForDay(startDate, dayNumber) {
  const start = parseDate(startDate);
  const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + dayNumber - 1);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

const SLOT_TIMES = {
  Morning: { meal: [8, 9], activity: [9, 12] },
  Afternoon: { meal: [13, 14], activity: [14, 17] },
  Evening: { activity: [18, 20], accommodation: [18, 19], meal: [20, 21] },
};

export function recommendationToItem(recommendation, context) {
  const date = dateForDay(context.startDate, recommendation.dayNumber);
  const [startHour, endHour] = SLOT_TIMES[recommendation.period][recommendation.type];
  const cost = Number(recommendation.estimatedCost);
  const costText = recommendation.type !== "accommodation" && Number.isFinite(cost)
    ? ` Estimated cost: ${cost.toLocaleString("en-US", { style: "currency", currency: recommendation.currency || "USD" })}.`
    : "";

  return {
    name: recommendation.title,
    itemType: recommendation.type === "meal" ? "Food Stop" : recommendation.type === "accommodation" ? "Accommodation" : "Activity",
    description: `${recommendation.description}${costText}`,
    startDatetime: `${date} ${String(startHour).padStart(2, "0")}:00:00`,
    endDatetime: `${date} ${String(endHour).padStart(2, "0")}:00:00`,
    dayNumber: recommendation.dayNumber,
    locationName: context.destination,
    destinationId: context.destinationId,
  };
}

export async function buildAuthenticatedItinerary(input, { onProgress = () => {} } = {}) {
  if (!localStorage.getItem("token")) {
    throw new Error("Please log in before building an itinerary.");
  }

  onProgress(8, "Checking your destination...");
  const context = {
    ...input,
    destinationId: await resolveDestinationId(input.destination, input.destinationId),
  };
  const placeholder = {
    name: "Preparing personalized itinerary",
    itemType: "Other",
    description: "Temporary item replaced after recommendations are generated.",
    startDatetime: `${context.startDate} 08:00:00`,
    endDatetime: `${context.startDate} 08:30:00`,
    dayNumber: 1,
    locationName: context.destination,
    destinationId: context.destinationId,
  };

  let tripId;
  try {
    onProgress(18, "Creating your trip...");
    const trip = await createDatabaseTrip({
      name: `${context.destination} Trip`,
      description: `Personalized trip for ${context.travelers} traveler${Number(context.travelers) === 1 ? "" : "s"} from ${context.currentLocation}.`,
      startDate: context.startDate,
      endDate: context.endDate,
      destinationId: context.destinationId,
      itineraryItems: [placeholder],
    });
    tripId = trip.tripId;
    const placeholderId = trip.itinerary?.[0]?.itineraryItemId;

    onProgress(32, "Saving your budget...");
    await createTripBudget(tripId, {
      budgetCeiling: Number(context.budget),
      currencyCode: "USD",
      notes: `Budget for ${context.travelers} traveler${Number(context.travelers) === 1 ? "" : "s"}.`,
    });

    onProgress(43, "Saving your interests...");
    for (const interest of context.interests) {
      await addTripInterest(tripId, interest);
    }

    onProgress(55, "Asking Gemini for personalized recommendations...");
    const result = await requestTripRecommendations(tripId);
    if (!result.available && (!Array.isArray(result.recommendations) || result.recommendations.length === 0)) {
      throw new Error(result.message || "Personalized recommendations are unavailable right now.");
    }

    const recommendations = Array.isArray(result.recommendations) ? result.recommendations : [];
    if (recommendations.length === 0) {
      throw new Error("Gemini returned no usable recommendations.");
    }

    onProgress(76, "Building your daily itinerary...");
    const items = recommendations.map((recommendation) => recommendationToItem(recommendation, context));
    for (const batch of chunk(items, BULK_ITEM_LIMIT)) {
      await createItineraryItems(tripId, batch);
    }
    if (placeholderId) await deleteItineraryItem(tripId, placeholderId);

    onProgress(94, "Finalizing your journey...");
    sessionStorage.setItem("voyagoTripId", String(tripId));
    sessionStorage.setItem("voyagoRecommendationModel", result.model || "Gemini");
    // Keep wizard-only values with the trip they belong to. A single set of
    // sessionStorage keys always describes the newest trip and causes older
    // cards to display that trip's flight and budget information.
    localStorage.setItem(`voyagoTripContext:${tripId}`, JSON.stringify({
      destination: context.destination,
      startDate: context.startDate,
      endDate: context.endDate,
      budget: Number(context.budget),
      travelers: Math.max(1, Number(context.travelers) || 1),
      currentLocation: context.currentLocation,
      interests: Array.isArray(context.interests) ? context.interests : [],
    }));
    saveWizardTrip({
      destination: context.destination,
      startDate: context.startDate,
      endDate: context.endDate,
      tripId,
    });
    onProgress(100, "Your itinerary is ready!");
    return tripId;
  } catch (error) {
    if (tripId) {
      try {
        await deleteDatabaseTrip(tripId);
      } catch (cleanupError) {
        // Preserve the original error when cleanup is unavailable.
      }
    }
    throw error;
  }
}
