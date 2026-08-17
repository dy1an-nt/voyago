import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchDatabaseTrip, fetchExpenses, fetchTripBudget } from "../api/client.js";

function isAbort(error) {
    return error?.name === "AbortError";
}

const INITIAL = {
    budget: null,
    expenses: [],
    itinerary: [],
    loading: true,
    error: null,
    sessionExpired: false,
    budgetMissing: false,
    itineraryFailed: false,
};

// Budget, expenses, and the trip's itinerary for the "which item is this for?"
// picker. allSettled, not all: the itinerary lookup only feeds that dropdown,
// so losing it must not take the budget and expense list down with it.
export function useTripExpenses() {
    const [searchParams] = useSearchParams();
    const tripId = searchParams.get("tripId") || sessionStorage.getItem("voyagoTripId") || "";
    const [state, setState] = useState(INITIAL);
    const [reloadToken, setReloadToken] = useState(0);

    const refetch = useCallback(() => setReloadToken((current) => current + 1), []);

    useEffect(() => {
        if (!tripId) {
            setState({ ...INITIAL, loading: false, error: "No trip selected — start from your Trips page." });
            return undefined;
        }
        if (!localStorage.getItem("token")) {
            setState({ ...INITIAL, loading: false, sessionExpired: true, error: "Please log in to view this budget." });
            return undefined;
        }

        const controller = new AbortController();
        setState((current) => ({ ...current, loading: true, error: null, sessionExpired: false }));

        (async () => {
            const [budgetResult, expenseResult, tripResult] = await Promise.allSettled([
                fetchTripBudget(tripId, { signal: controller.signal }),
                fetchExpenses(tripId, { signal: controller.signal }),
                fetchDatabaseTrip(tripId, { signal: controller.signal }),
            ]);

            if (controller.signal.aborted) return;

            const budgetError = budgetResult.status === "rejected" ? budgetResult.reason : null;
            if (budgetError && isAbort(budgetError)) return;

            // A 404 from the budget endpoint means one of two different things:
            // this trip genuinely has no budget row, or requireTripOwnership
            // refused the trip itself — it 404s rather than 403s so a stranger's
            // trip id can't be probed for existence. Only the first is an
            // actionable empty state, and only the trip lookup separates them.
            const budgetMissing = budgetError?.status === 404 && tripResult.status === "fulfilled";
            if (budgetError && !budgetMissing) {
                // When the trip lookup failed too, it is the better explanation:
                // the budget 404 is a symptom of not being able to see the trip.
                const reported =
                    tripResult.status === "rejected" && !isAbort(tripResult.reason) ? tripResult.reason : budgetError;
                setState({
                    ...INITIAL,
                    loading: false,
                    sessionExpired: reported.status === 401,
                    error: reported.message || "Could not load this trip's budget.",
                });
                return;
            }

            const expenseError = expenseResult.status === "rejected" ? expenseResult.reason : null;
            if (expenseError && !isAbort(expenseError) && !budgetMissing) {
                setState({
                    ...INITIAL,
                    loading: false,
                    sessionExpired: expenseError.status === 401,
                    error: expenseError.message || "Could not load this trip's expenses.",
                });
                return;
            }

            setState({
                budget: budgetResult.status === "fulfilled" ? budgetResult.value : null,
                expenses: expenseResult.status === "fulfilled" ? expenseResult.value : [],
                itinerary: tripResult.status === "fulfilled" ? tripResult.value.itinerary || [] : [],
                loading: false,
                error: null,
                sessionExpired: false,
                budgetMissing,
                itineraryFailed: tripResult.status !== "fulfilled" && !isAbort(tripResult.reason),
            });
        })();

        return () => controller.abort();
        // searchParams is a fresh object each render; tripId is the value that matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tripId, reloadToken]);

    return { tripId, ...state, refetch };
}
