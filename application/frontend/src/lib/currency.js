// The convert endpoint always resolves 200 — an external provider outage is
// never a 5xx here — so "did it work" is read off `source`, not the status
// code. "unavailable" means both the live provider and the cached-rate
// fallback came up empty, and convertedAmount/rate are null.
export const RATE_SOURCES = { LIVE: "live", CACHED: "cached", UNAVAILABLE: "unavailable" };

export function isUnavailable(result) {
    return !result || result.convertedAmount == null;
}

export function money(amount, currencyCode) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return "—";
    try {
        return value.toLocaleString("en-US", { style: "currency", currency: currencyCode, maximumFractionDigits: 2 });
    } catch {
        // Intl throws on a code it does not recognise; keep the digits.
        return `${value.toFixed(2)} ${currencyCode}`;
    }
}

// Rates need more precision than money: 1 USD = 0.0066 GBP rounds to nothing
// at two decimals.
export function rateLine(result) {
    if (isUnavailable(result) || result.rate == null) return null;
    const rate = Number(result.rate).toLocaleString(undefined, { maximumFractionDigits: 4 });
    return `1 ${result.from} = ${rate} ${result.to}`;
}

export function stalenessNote(result) {
    if (!result) return "";
    if (result.source === RATE_SOURCES.CACHED) return " (cached rate)";
    if (result.source === RATE_SOURCES.UNAVAILABLE) return " (rate unavailable)";
    return "";
}

export function formatUpdated(retrievedAt) {
    if (!retrievedAt) return "";
    const date = new Date(retrievedAt);
    if (Number.isNaN(date.getTime())) return "";
    return `Last updated: ${new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(date)}`;
}

export function formatTimestamp(value) {
    const date = value ? new Date(value) : new Date();
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    }).format(date);
}

// Expenses carry no category of their own — they attach to an itinerary item,
// whose itemType is the closest real equivalent to the mockup's grouping.
export const CATEGORY_META = {
    "Food Stop": { label: "Meals", icon: "fa-bowl-food" },
    Accommodation: { label: "Lodging", icon: "fa-hotel" },
    Transportation: { label: "Transportation", icon: "fa-car" },
    Flight: { label: "Flights", icon: "fa-plane-departure" },
    Activity: { label: "Activities", icon: "fa-person-hiking" },
    Attraction: { label: "Attractions", icon: "fa-landmark" },
    Shop: { label: "Shopping", icon: "fa-cart-shopping" },
    Other: { label: "Other", icon: "fa-receipt" },
};

export function categoryMeta(itemType) {
    return CATEGORY_META[itemType] || CATEGORY_META.Other;
}
