// U.S. Department of State advisory levels, as stored on Destination.advisory_level.
export const ADVISORY_LABELS = {
    1: "Exercise Normal Precautions",
    2: "Exercise Increased Caution",
    3: "Reconsider Travel",
    4: "Do Not Travel",
};

export function advisoryLabel(level) {
    return ADVISORY_LABELS[level] || null;
}

export function describeAdvisory(level) {
    return ADVISORY_LABELS[level]
        ? `U.S. Department of State — Level ${level}: ${ADVISORY_LABELS[level]}`
        : "U.S. Department of State advisory not applicable.";
}

// Lower is safer; a missing level is styled neutrally rather than as "good".
export function advisoryTone(level) {
    if (level === 1) return "text-good-text";
    if (level === 2) return "text-warn-text";
    if (level === 3 || level === 4) return "text-danger-text";
    return "text-white/60";
}

export function formatCoordinates(latitude, longitude) {
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return `${Math.abs(lat).toFixed(3)}° ${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(3)}° ${lon >= 0 ? "E" : "W"}`;
}

// Rates are only meaningful alongside the home currency they were quoted
// against, and the provider can legitimately have no rate for a pair.
export function formatExchangeRate(currency) {
    if (!currency?.code) return null;
    if (currency.exchangeRate == null) return `${currency.code} — rate unavailable`;
    const rate = Number(currency.exchangeRate).toLocaleString(undefined, { maximumFractionDigits: 4 });
    return `1 ${currency.homeCurrencyCode} = ${rate} ${currency.code}`;
}
