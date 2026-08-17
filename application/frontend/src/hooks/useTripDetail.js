import { useCallback, useEffect, useMemo, useState } from "react";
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

// Merges the database trip/budget/interests with the sessionStorage/localStorage
// context the wizard left behind, mirroring itinerary.js's precedence: database
// wins when present, then the stored wizard context, then the URL, and persists
// the resolved values back to session/local storage for any still-legacy page
// (EnterExpenses.html, etc.) that reads them directly.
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

export function useTripDetail() {
    const tripId = useMemo(
        () => new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId") || "",
        [],
    );
    const [state, setState] = useState({ trip: null, summary: null, loading: true, error: null });

    const refetch = useCallback(async () => {
        if (!tripId || !localStorage.getItem("token")) {
            setState({ trip: null, summary: null, loading: false, error: tripId ? null : "No trip selected." });
            return;
        }
        setState((current) => ({ ...current, loading: true, error: null }));

        const [tripResult, budgetResult, interestResult] = await Promise.allSettled([
            fetchDatabaseTrip(tripId),
            fetchTripBudget(tripId),
            fetchTripInterests(tripId),
        ]);

        if (tripResult.status !== "fulfilled") {
            setState({ trip: null, summary: null, loading: false, error: tripResult.reason?.message || "Could not load this trip." });
            return;
        }

        const trip = tripResult.value;
        const budget = budgetResult.status === "fulfilled" ? budgetResult.value : null;
        const interests = interestResult.status === "fulfilled" ? interestResult.value : [];
        const summary = resolveSummary({
            tripId,
            trip,
            budget,
            interests,
            interestsLoaded: interestResult.status === "fulfilled",
            urlParams: new URLSearchParams(window.location.search),
            stored: readTripContext(tripId),
        });

        setState({ trip, summary, loading: false, error: null });
    }, [tripId]);

    useEffect(() => {
        refetch();
    }, [refetch]);

    return { tripId, ...state, refetch };
}
