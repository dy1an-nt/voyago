export const PERIODS = ["Morning", "Afternoon", "Evening"];

export function periodFor(item) {
    const hour = Number(String(item.startDatetime || "").slice(11, 13));
    return hour < 13 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
}

export function itemType(item) {
    return item.itemType === "Food Stop" ? "meal" : item.itemType === "Activity" ? "activity" : "accommodation";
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
