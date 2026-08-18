export const PERIODS = ["Morning", "Afternoon", "Evening"];

export function periodFor(item) {
    const hour = Number(String(item.startDatetime || "").slice(11, 13));
    return hour < 13 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
}

export function itemType(item) {
    if (item.itemType === "Food Stop") return "meal";
    if (item.itemType === "Accommodation") return "accommodation";
    if (item.itemType === "Transportation") return "transportation";
    return "activity";
}

// Recommendation costs are appended to the description as " Estimated cost: $X."
// rather than stored as a separate column - parse it back out.
export function itemCost(item) {
    const match = String(item.description || "").match(/ Estimated cost:\s*[^\d]*([\d,.]+)/i);
    return match ? Number.parseFloat(match[1].replace(/,/g, "")) || 0 : 0;
}

export function money(value) {
    return Number(value).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function dateOnly(value) {
    return String(value || "").match(/^\d{4}-\d{2}-\d{2}/)?.[0] || null;
}

// null means "trip length unknown", which is different from a one-day trip -
// returning 1 would bill a day of airport transfers against a trip that
// couldn't be loaded at all.
export function tripDays(trip) {
    const start = new Date(`${dateOnly(trip?.startDate)}T00:00:00Z`);
    const end = new Date(`${dateOnly(trip?.endDate)}T00:00:00Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;
    return Math.floor((end - start) / 86400000) + 1;
}

export function estimateTransportation(trip, travelers) {
    const days = tripDays(trip);
    if (!days) return 0;
    const airportTransfersPerTraveler = days > 1 ? 50 : 25;
    const localTransitDays = Math.max(0, days - 2);
    return travelers * (airportTransfersPerTraveler + localTransitDays * 12);
}

function parseDate(value) {
    const [year, month, day] = String(value).split("-").map(Number);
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

// Turns one recommendation (Gemini's or the backend's non-AI fallback — the
// shapes are identical) into the ItineraryItem body /itinerary/bulk accepts.
// The cost has no column of its own, so it is appended to the description in
// the exact format itemCost() parses back out.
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

function databaseDatetime(value) {
    const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/);
    return match ? `${match[1]} ${match[2]}:${match[3] || "00"}` : value;
}

export function createReplacementPayload(item, replacement = null) {
    const cost = Number(replacement?.estimatedCost);
    return {
        name: replacement?.title || item.name,
        itemType: item.itemType,
        description: replacement ? `${replacement.description} Estimated cost: ${money(Number.isFinite(cost) ? cost : 0)}.` : item.description,
        startDatetime: databaseDatetime(item.startDatetime),
        endDatetime: databaseDatetime(item.endDatetime),
        dayNumber: item.dayNumber,
        locationName: item.locationName,
        destinationId: item.destinationId,
    };
}
