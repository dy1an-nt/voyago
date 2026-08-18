import { useCallback, useState } from "react";
import { fetchDestinationReadiness, fetchDestinationSummary } from "../api/client.js";

export const MAX_COMPARED = 3;

// The summary is the required half — name, country, advisory level, coordinates.
// Readiness adds currency, safety advisories and health requirements, but it
// reaches external providers and can fail on its own; when it does this keeps
// the column rather than dropping the destination entirely.
async function loadDestination(name, homeCurrencyCode, signal) {
    const summary = await fetchDestinationSummary(name, { signal });
    if (!summary) return null;

    let readiness = null;
    let readinessFailed = false;
    try {
        readiness = await fetchDestinationReadiness(name, homeCurrencyCode, { signal });
    } catch (error) {
        if (error?.name === "AbortError") throw error;
        readinessFailed = true;
    }

    return {
        key: String(summary.destinationId ?? name),
        destinationId: summary.destinationId,
        name: summary.name,
        countryName: summary.countryName,
        locationName: summary.locationName,
        advisoryLevel: summary.advisoryLevel,
        summary: summary.summary,
        readinessNotes: summary.readinessNotes,
        stale: Boolean(summary.stale),
        latitude: readiness?.coordinates?.latitude ?? summary.latitude,
        longitude: readiness?.coordinates?.longitude ?? summary.longitude,
        currency: readiness?.currency ?? null,
        safetyAdvisories: readiness?.safetyAdvisories ?? [],
        healthRequirements: readiness?.healthRequirements ?? [],
        readinessFailed,
    };
}

export function useDestinationComparison(homeCurrencyCode = "USD") {
    const [destinations, setDestinations] = useState([]);
    const [status, setStatus] = useState({ state: "idle", message: "" });

    const add = useCallback(
        async (name) => {
            const trimmed = String(name || "").trim();
            if (!trimmed) return;
            if (destinations.length >= MAX_COMPARED) {
                setStatus({ state: "error", message: `You can compare up to ${MAX_COMPARED} destinations at once.` });
                return;
            }
            if (destinations.some((item) => item.name.toLowerCase() === trimmed.toLowerCase())) {
                setStatus({ state: "error", message: `${trimmed} is already in the comparison.` });
                return;
            }

            setStatus({ state: "loading", message: "" });
            try {
                const loaded = await loadDestination(trimmed, homeCurrencyCode);
                if (!loaded) {
                    setStatus({ state: "error", message: `No destination named "${trimmed}" is in the database yet.` });
                    return;
                }
                setDestinations((current) => [...current, loaded]);
                setStatus({ state: "idle", message: "" });
            } catch (error) {
                setStatus({ state: "error", message: error.message || "That destination could not be loaded." });
            }
        },
        [destinations, homeCurrencyCode],
    );

    const remove = useCallback((key) => {
        setDestinations((current) => current.filter((item) => item.key !== key));
        setStatus({ state: "idle", message: "" });
    }, []);

    const clearStatus = useCallback(() => setStatus({ state: "idle", message: "" }), []);

    return { destinations, status, add, remove, clearStatus };
}
