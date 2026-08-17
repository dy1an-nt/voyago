import { createContext, useCallback, useRef, useState } from "react";
import { convertCurrency } from "../api/client.js";

// Itinerary costs are stored and budgeted in USD, but a traveler reads the plan
// in the money they will actually spend at the destination. One rate is fetched
// per trip and shared by every panel that writes a price (itinerary list,
// flight, accommodation), so the budget table can't end up half converted.
export const LocalCurrencyContext = createContext(null);

export function LocalCurrencyProvider({ children }) {
    const [rateState, setRateState] = useState({ code: null, rate: null, source: null });
    const loadedFor = useRef(null);

    const loadLocalRate = useCallback(async (trip) => {
        const code =
            trip?.destinations?.find((destination) => destination.isPrimary)?.currencyCode ||
            trip?.destinations?.[0]?.currencyCode ||
            null;
        // Nothing worth showing when the destination already prices in USD.
        if (!code || code === "USD" || loadedFor.current === code) return;
        loadedFor.current = code;

        try {
            const result = await convertCurrency(1, "USD", code);
            if (result?.convertedAmount == null) return;
            setRateState({ code, rate: Number(result.convertedAmount), source: result.source });
        } catch {
            // NFR 3.2: an unavailable rate degrades to USD-only. It must never
            // block the itinerary the traveler came to read.
        }
    }, []);

    const formatLocal = useCallback(
        (usd) => {
            const amount = Number(usd);
            if (!rateState.rate || !Number.isFinite(amount)) return null;
            const converted = amount * rateState.rate;
            try {
                return converted.toLocaleString(undefined, {
                    style: "currency",
                    currency: rateState.code,
                    // Cents matter on a $5 snack, not on a $3,000 total.
                    maximumFractionDigits: converted >= 100 ? 0 : 2,
                });
            } catch {
                return `${Math.round(converted).toLocaleString()} ${rateState.code}`;
            }
        },
        [rateState],
    );

    // "$50 ≈ €44". USD stays primary - it is what stored costs and the budget
    // ceiling are denominated in. sourceCurrency guards against converting an
    // amount a provider already returned in something other than USD. Returns
    // { primary, local } rather than a formatted string so callers render it
    // as JSX (two spans) instead of dangerouslySetInnerHTML.
    const withLocal = useCallback(
        (formattedUsd, usd, sourceCurrency = "USD") => {
            if (sourceCurrency !== "USD") return { primary: formattedUsd, local: null };
            return { primary: formattedUsd, local: formatLocal(usd) };
        },
        [formatLocal],
    );

    const rateNoteText = useCallback(() => {
        if (!rateState.rate) return null;
        const rate = rateState.rate.toLocaleString(undefined, { maximumFractionDigits: rateState.rate >= 100 ? 0 : 4 });
        return rateState.source === "cached"
            ? `Converted at 1 USD = ${rate} ${rateState.code} (cached rate). Amounts are estimates.`
            : `Converted at 1 USD = ${rate} ${rateState.code}. Amounts are estimates and the rate changes daily.`;
    }, [rateState]);

    return (
        <LocalCurrencyContext.Provider value={{ loadLocalRate, formatLocal, withLocal, rateNoteText }}>
            {children}
        </LocalCurrencyContext.Provider>
    );
}
