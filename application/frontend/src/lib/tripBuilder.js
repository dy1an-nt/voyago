import {
    addTripInterest,
    createDatabaseTrip,
    createTripBudget,
    deleteDatabaseTrip,
    fetchDatabaseTrip,
    fetchDestinationSuggestions,
    requestReplacementCandidates,
    updateItineraryItem,
} from "../api/client.js";
import { recommendationToItem } from "./itinerary.js";
import { saveWizardTrip } from "./trips.js";

const PLACEHOLDER_NAME = "Preparing personalized itinerary";
const REPLACEMENT_DEADLINE_MS = 3200;

function normalize(value) {
    return String(value || "").trim().toLocaleLowerCase();
}

// The wizard may carry a destinationId already; when it doesn't, the typed name
// has to resolve to an exact database row — the trip cannot be created against
// a free-text destination.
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

// Creates the trip, its budget and its interests, leaving a placeholder
// itinerary item behind. The daily plans are generated afterwards by
// useProgressiveItinerary, on the itinerary page — so the traveler gets a
// usable page as soon as the trip exists rather than waiting on Gemini.
export async function createAuthenticatedTrip(input, { onProgress = () => {} } = {}) {
    if (!localStorage.getItem("token")) {
        throw new Error("Please log in before building an itinerary.");
    }

    onProgress(8, "Checking your destination...");
    const context = {
        ...input,
        destinationId: await resolveDestinationId(input.destination, input.destinationId),
    };
    const travelerSuffix = Number(context.travelers) === 1 ? "" : "s";
    const placeholder = {
        name: PLACEHOLDER_NAME,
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
            description: `Personalized trip for ${context.travelers} traveler${travelerSuffix} from ${context.currentLocation}.`,
            startDate: context.startDate,
            endDate: context.endDate,
            destinationId: context.destinationId,
            itineraryItems: [placeholder],
        });
        tripId = trip.tripId;
        const placeholderId = trip.itinerary?.[0]?.itineraryItemId;

        onProgress(32, "Saving your trip preferences...");
        await Promise.all([
            createTripBudget(tripId, {
                budgetCeiling: Number(context.budget),
                currencyCode: "USD",
                notes: `Budget for ${context.travelers} traveler${travelerSuffix}.`,
            }),
            ...context.interests.map((interest) => addTripInterest(tripId, interest)),
        ]);

        sessionStorage.setItem("voyagoTripId", String(tripId));
        localStorage.setItem(
            `voyagoTripContext:${tripId}`,
            JSON.stringify({
                destination: context.destination,
                startDate: context.startDate,
                endDate: context.endDate,
                budget: Number(context.budget),
                travelers: Math.max(1, Number(context.travelers) || 1),
                currentLocation: context.currentLocation,
                interests: Array.isArray(context.interests) ? context.interests : [],
            }),
        );
        saveWizardTrip({
            destination: context.destination,
            startDate: context.startDate,
            endDate: context.endDate,
            tripId,
        });
        onProgress(100, "Opening your itinerary...");
        return { tripId, context, placeholderId };
    } catch (error) {
        // A half-created trip is worse than none: the traveler would find a
        // trip with no budget or interests and no way to tell it apart.
        if (tripId) {
            try {
                await deleteDatabaseTrip(tripId);
            } catch {
                // Best effort — the original failure is the one worth reporting.
            }
        }
        throw error;
    }
}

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

// Replaces only the activities that match the flagged interest, leaving the
// rest of the schedule untouched — a full regeneration would discard plans the
// traveler already customized.
export async function rebuildItineraryWithoutInterest(job, { onProgress = () => {} } = {}) {
    const { tripId, removedInterest } = job;
    const pattern = riskPattern(removedInterest);
    onProgress(15, "Loading your existing itinerary...");
    const trip = await fetchDatabaseTrip(tripId);
    const affected = (trip.itinerary || []).filter(
        (item) => item.itemType === "Activity" && pattern.test(`${item.name} ${item.description}`),
    );
    if (!affected.length) {
        throw new Error(`No itinerary activity related to “${removedInterest}” was found to replace.`);
    }

    onProgress(40, "Finding safe replacement activities...");
    const destination = trip.destinations?.[0];
    const context = {
        startDate: String(trip.startDate).slice(0, 10),
        destination: destination?.city || trip.name,
        destinationId: destination?.destinationId,
    };

    const replacements = await Promise.all(
        affected.map(async (oldItem) => {
            const period = periodFor(oldItem);
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), REPLACEMENT_DEADLINE_MS);
            let recommendation;
            try {
                const result = await requestReplacementCandidates(
                    tripId,
                    { dayNumber: oldItem.dayNumber, period, type: "activity", exclude: [oldItem.name, removedInterest] },
                    { signal: controller.signal },
                );
                recommendation = (result.candidates || []).find((item) => !pattern.test(`${item.title} ${item.description}`));
            } catch {
                // A fast local replacement keeps the rebuild within the presentation target.
            } finally {
                clearTimeout(timer);
            }
            return (
                recommendation || {
                    dayNumber: oldItem.dayNumber,
                    period,
                    type: "activity",
                    title: `Cultural landmark visit in ${context.destination}`,
                    description: `Explore a well-known indoor cultural attraction in ${context.destination}.`,
                    estimatedCost: 25,
                    currency: "USD",
                }
            );
        }),
    );

    onProgress(78, "Replacing only the flagged activities...");
    await Promise.all(
        affected.map(async (oldItem, index) => {
            const replacement = recommendationToItem(replacements[index], context);
            await updateItineraryItem(tripId, oldItem.itineraryItemId, {
                name: replacement.name,
                itemType: replacement.itemType,
                description: replacement.description,
                locationName: replacement.locationName,
                destinationId: replacement.destinationId,
            });
        }),
    );
    onProgress(100, "Your updated itinerary is ready!");
    return tripId;
}
