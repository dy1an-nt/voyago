const STATUS_COLORS = {
    finished: "#ffe25a",
    "in-progress": "#ffc05f",
    coming: "#a77df2",
};

export function formatMoney(amount, currencyCode) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return "$0.00";
    return value.toLocaleString("en-US", {
        style: "currency",
        currency: currencyCode || "USD",
        maximumFractionDigits: 2,
    });
}

// Returns a conic-gradient() background string for the trip-status pie, or
// null when there's nothing to chart (caller falls back to a flat color).
export function pieGradient(counts, total) {
    if (total === 0) return null;
    let angle = 0;
    const stops = ["finished", "in-progress", "coming"].map((key) => {
        const start = angle;
        angle += (counts[key] / total) * 360;
        return `${STATUS_COLORS[key]} ${start}deg ${angle}deg`;
    });
    return `conic-gradient(${stops.join(", ")})`;
}
