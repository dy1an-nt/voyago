import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchDatabaseTrip, fetchTripBudget, fetchTripInterests } from "../api/client.js";

function readTripContext(tripId) {
    if (!tripId) return {};
    try {
        return JSON.parse(localStorage.getItem(`voyagoTripContext:${tripId}`) || "{}") || {};
    } catch {
        return {};
    }
}

function descriptionContext(description) {
    const text = String(description || "");
    return {
        travelers: Number(text.match(/for\s+(\d+)\s+traveler/i)?.[1]) || undefined,
        currentLocation: text.match(/\sfrom\s(.+?)\.?$/i)?.[1]?.replace(/\.$/, ""),
    };
}

function isAbort(error) {
    return error?.name === "AbortError";
}

// Merges the database trip/budget/interests with the sessionStorage/localStorage
// context the wizard left behind, mirroring itinerary.js's precedence: database
// wins when present, then the stored wizard context, then the URL, and persists
// the resolved values back to session/local storage for any still-legacy page
// (EnterExpenses.html, etc.) that reads them directly. No invented defaults —
// an unknown value resolves empty so the UI can show "Not set" rather than a
// destination or budget the traveler never entered.
function resolveSummary({ tripId, trip, budget, interests, interestsLoaded, urlParams, stored }) {
    const inferred = descriptionContext(trip?.description);
    const destination = trip?.destinations?.[0]?.city || stored.destination || urlParams.get("destination") || "";
    const rawBudget = budget?.budgetCeiling ?? stored.budget ?? urlParams.get("budget") ?? "";
    const currentLocation = stored.currentLocation || inferred.currentLocation || urlParams.get("currentLocation") || "";
    const travelers = stored.travelers || inferred.travelers || urlParams.get("travelers") || "";
    const startDate = String(trip?.startDate || stored.startDate || urlParams.get("startDate") || "").slice(0, 10);
    const endDate = String(trip?.endDate || stored.endDate || urlParams.get("endDate") || "").slice(0, 10);
    const resolvedInterests = interestsLoaded ? interests.map((item) => item.keyword).filter(Boolean) : stored.interests || [];
    const budgetNumber = Number(String(rawBudget).replace(/[^0-9.]/g, ""));

    if (destination) sessionStorage.setItem("voyagoDestination", destination);
    if (budgetNumber > 0) sessionStorage.setItem("voyagoBudget", String(budgetNumber));
    if (currentLocation) sessionStorage.setItem("voyagoCurrentLocation", currentLocation);
    if (travelers) sessionStorage.setItem("voyagoTravelers", String(travelers));
    if (startDate) sessionStorage.setItem("voyagoStartDate", startDate);
    if (endDate) sessionStorage.setItem("voyagoEndDate", endDate);
    if (resolvedInterests.length) sessionStorage.setItem("voyagoInterests", JSON.stringify(resolvedInterests));
    if (tripId) {
        sessionStorage.setItem("voyagoTripId", String(tripId));
        localStorage.setItem(
            `voyagoTripContext:${tripId}`,
            JSON.stringify({
                ...stored,
                destination,
                budget: budgetNumber || stored.budget,
                travelers: Number(travelers) || stored.travelers,
                currentLocation,
                startDate,
                endDate,
                interests: resolvedInterests,
            }),
        );
    }

    return {
        destination,
        budget: Number.isFinite(budgetNumber) && budgetNumber > 0 ? budgetNumber : null,
        travelers: travelers || "",
        currentLocation,
        interests: resolvedInterests,
        startDate,
        endDate,
    };
}

const INITIAL = { trip: null, summary: null, loading: true, error: null, sessionExpired: false, partial: [] };

export function useTripDetail() {
    const [searchParams] = useSearchParams();
    const tripId = searchParams.get("tripId") || sessionStorage.getItem("voyagoTripId") || "";
    const [state, setState] = useState(INITIAL);
    const [reloadToken, setReloadToken] = useState(0);

    const refetch = useCallback(() => setReloadToken((current) => current + 1), []);

    useEffect(() => {
        if (!tripId) {
            setState({ ...INITIAL, loading: false, error: "No trip selected." });
            return undefined;
        }
        if (!localStorage.getItem("token")) {
            setState({ ...INITIAL, loading: false, sessionExpired: true, error: "Please log in to view this trip." });
            return undefined;
        }

        const controller = new AbortController();
        setState((current) => ({ ...current, loading: true, error: null, sessionExpired: false }));

        (async () => {
            // allSettled, not all: a failed budget or interests lookup degrades
            // those two summary fields instead of blanking the whole itinerary.
            const [tripResult, budgetResult, interestResult] = await Promise.allSettled([
                fetchDatabaseTrip(tripId, { signal: controller.signal }),
                fetchTripBudget(tripId, { signal: controller.signal }),
                fetchTripInterests(tripId, { signal: controller.signal }),
            ]);

            if (controller.signal.aborted) return;

            if (tripResult.status !== "fulfilled") {
                if (isAbort(tripResult.reason)) return;
                setState({
                    ...INITIAL,
                    loading: false,
                    sessionExpired: tripResult.reason?.status === 401,
                    error: tripResult.reason?.message || "Could not load this trip.",
                });
                return;
            }

            const partial = [];
            if (budgetResult.status !== "fulfilled" && !isAbort(budgetResult.reason)) partial.push("budget");
            if (interestResult.status !== "fulfilled" && !isAbort(interestResult.reason)) partial.push("interests");

            const summary = resolveSummary({
                tripId,
                trip: tripResult.value,
                budget: budgetResult.status === "fulfilled" ? budgetResult.value : null,
                interests: interestResult.status === "fulfilled" ? interestResult.value : [],
                interestsLoaded: interestResult.status === "fulfilled",
                urlParams: searchParams,
                stored: readTripContext(tripId),
            });

            setState({ trip: tripResult.value, summary, loading: false, error: null, sessionExpired: false, partial });
        })();

        return () => controller.abort();
        // searchParams is a fresh object each render; tripId is the value that matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tripId, reloadToken]);

    return { tripId, ...state, refetch };
}
