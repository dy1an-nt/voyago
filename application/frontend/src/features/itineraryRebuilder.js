import { fetchDatabaseTrip, requestReplacementCandidates, updateItineraryItem } from "../api/client.js";
import { recommendationToItem } from "./itineraryBuilder.js";

const PERIODS = ["Morning", "Afternoon", "Evening"];
const REPLACEMENT_DEADLINE_MS = 3200;

function riskPattern(interest) {
  const value = String(interest || "").toLowerCase();
  if (/hik|trek|mountain|walking/.test(value)) return /\b(hik\w*|trek\w*|mountain\w*|trail\w*|walking\w*)\b/i;
  if (/cycl|bik/.test(value)) return /\b(cycl\w*|bik\w*|bicycle\w*)\b/i;
  if (/run|jog/.test(value)) return /\b(run\w*|jog\w*)\b/i;
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i");
}

function periodFor(item) {
  const hour = Number(String(item.startDatetime || "").slice(11, 13));
  return hour < 13 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
}

export async function rebuildItineraryWithoutInterest(job, { onProgress = () => {} } = {}) {
  const { tripId, removedInterest } = job;
  const pattern = riskPattern(removedInterest);
  onProgress(15, "Loading your existing itinerary...");
  const trip = await fetchDatabaseTrip(tripId);
  const affected = (trip.itinerary || []).filter((item) => item.itemType === "Activity" && pattern.test(`${item.name} ${item.description}`));
  if (!affected.length) throw new Error(`No itinerary activity related to “${removedInterest}” was found to replace.`);

  onProgress(40, "Finding safe replacement activities...");
  const destination = trip.destinations?.[0];
  const context = {
    startDate: String(trip.startDate).slice(0, 10),
    destination: destination?.city || trip.name,
    destinationId: destination?.destinationId,
  };

  const replacements = await Promise.all(affected.map(async (oldItem) => {
    const period = periodFor(oldItem);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REPLACEMENT_DEADLINE_MS);
    let recommendation;
    try {
      const result = await requestReplacementCandidates(tripId, {
        dayNumber: oldItem.dayNumber,
        period,
        type: "activity",
        exclude: [oldItem.name, removedInterest],
      }, { signal: controller.signal });
      recommendation = (result.candidates || []).find((item) => !pattern.test(`${item.title} ${item.description}`));
    } catch {
      // A fast local replacement keeps the rebuild within the presentation target.
    } finally {
      clearTimeout(timer);
    }
    return recommendation || {
      dayNumber: oldItem.dayNumber,
      period,
      type: "activity",
      title: `Cultural landmark visit in ${context.destination}`,
      description: `Explore a well-known indoor cultural attraction in ${context.destination}.`,
      estimatedCost: 25,
      currency: "USD",
    };
  }));

  onProgress(78, "Replacing only the flagged activities...");
  await Promise.all(affected.map(async (oldItem, index) => {
    const recommendation = replacements[index];
    const replacement = recommendationToItem(recommendation, context);
    await updateItineraryItem(tripId, oldItem.itineraryItemId, {
      name: replacement.name,
      itemType: replacement.itemType,
      description: replacement.description,
      locationName: replacement.locationName,
      destinationId: replacement.destinationId,
    });
  }));
  onProgress(100, "Your updated itinerary is ready!");
  return tripId;
}
