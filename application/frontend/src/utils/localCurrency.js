import { convertCurrency } from "../api/client.js";

// Itinerary costs are stored and budgeted in USD, but a traveler reads the plan
// in the money they will actually spend at the destination. One rate is fetched
// per page load and shared by every feature that writes a price, so the budget
// table cannot end up half converted - three separate features write to those
// same cells (databaseItinerary, flightRecommendation, accommodationRecommendation).
const state = { code: null, rate: null, source: null };

export function localRateCode() {
    return state.code;
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

// Resolve the destination currency for a trip and cache one USD -> local rate.
// Safe to call more than once; later calls for the same currency are no-ops.
export async function loadLocalRate(trip) {
    const code = trip?.destinations?.find((destination) => destination.isPrimary)?.currencyCode
        || trip?.destinations?.[0]?.currencyCode
        || null;
    // Nothing worth showing when the destination already prices in USD.
    if (!code || code === "USD" || code === state.code) return;

    try {
        const result = await convertCurrency(1, "USD", code);
        if (result?.convertedAmount == null) return;
        state.code = code;
        state.rate = Number(result.convertedAmount);
        state.source = result.source;
    } catch {
        // NFR 3.2: an unavailable rate degrades to USD-only. It must never
        // block the itinerary the traveler came to read.
    }
}

export function formatLocal(usd) {
    const amount = Number(usd);
    if (!state.rate || !Number.isFinite(amount)) return null;
    const converted = amount * state.rate;
    try {
        return converted.toLocaleString(undefined, {
            style: "currency",
            currency: state.code,
            // Cents matter on a $5 snack, not on a $3,000 total.
            maximumFractionDigits: converted >= 100 ? 0 : 2,
        });
    } catch {
        // Intl throws on a currency code it does not recognise; show digits
        // plus the code rather than dropping the conversion entirely.
        return `${Math.round(converted).toLocaleString()} ${state.code}`;
    }
}

// "$50 ≈ €44". USD stays primary - it is what the stored costs and the budget
// ceiling are denominated in. `sourceCurrency` guards against converting an
// amount a provider already returned in something other than USD.
export function withLocal(formattedUsd, usd, sourceCurrency = "USD") {
    if (sourceCurrency !== "USD") return escapeHtml(formattedUsd);
    const local = formatLocal(usd);
    return local
        ? `${escapeHtml(formattedUsd)} <span class="local-amount">≈ ${escapeHtml(local)}</span>`
        : escapeHtml(formattedUsd);
}

// Disclose the rate rather than presenting a converted figure as fact - the
// same disclosure the currency converter page already makes.
export function rateNoteText() {
    if (!state.rate) return null;
    const rate = state.rate.toLocaleString(undefined, { maximumFractionDigits: state.rate >= 100 ? 0 : 4 });
    return state.source === "cached"
        ? `Converted at 1 USD = ${rate} ${state.code} (cached rate). Amounts are estimates.`
        : `Converted at 1 USD = ${rate} ${state.code}. Amounts are estimates and the rate changes daily.`;
}

export function renderRateNote() {
    const note = document.getElementById("exchange_rate_note");
    if (!note) return;
    const text = rateNoteText();
    if (!text) {
        note.setAttribute("hidden", "");
        return;
    }
    note.textContent = text;
    note.removeAttribute("hidden");
}
