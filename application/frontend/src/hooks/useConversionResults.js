import { useEffect, useState } from "react";
import { convertCurrency, fetchDatabaseTrip, fetchExpenses, fetchTripBudget } from "../api/client.js";
import { categoryMeta, isUnavailable } from "../lib/currency.js";

function isAbort(error) {
    return error?.name === "AbortError";
}

const INITIAL = { data: null, loading: true, error: null, sessionExpired: false, budgetMissing: false };

// Expenses already carry convertedAmount in the budget's own currency, priced
// at the rate stored when each was recorded. Totalling those and applying one
// budget-currency -> target rate keeps this page's numbers identical to the
// budget page's "spent", which per-expense live conversion did not: it re-priced
// every expense at today's rate and drifted from the figure the API enforces.
function summarize({ trip, budget, expenses, rate, to }) {
    const itemTypeById = new Map((trip.itinerary || []).map((item) => [item.itineraryItemId, item.itemType]));
    const active = expenses.filter((expense) => expense.expenseStatus !== "Cancelled");

    const groups = new Map();
    for (const expense of active) {
        const itemType = itemTypeById.get(expense.itineraryItemId) || "Other";
        if (!groups.has(itemType)) {
            groups.set(itemType, { itemType, count: 0, originalTotal: 0, currencies: new Set(), budgetTotal: 0 });
        }
        const group = groups.get(itemType);
        group.count += 1;
        group.originalTotal += Number(expense.amount);
        group.currencies.add(expense.currencyCode);
        group.budgetTotal += Number(expense.convertedAmount);
    }

    const categories = [...groups.values()].map((group) => ({
        ...group,
        meta: categoryMeta(group.itemType),
        singleCurrency: group.currencies.size === 1 ? [...group.currencies][0] : null,
        converted: rate == null ? null : group.budgetTotal * rate,
    }));

    const spentInBudgetCurrency = active.reduce((sum, expense) => sum + Number(expense.convertedAmount), 0);
    const totalConverted = rate == null ? null : spentInBudgetCurrency * rate;
    const convertedBudget = rate == null ? null : Number(budget.budgetCeiling) * rate;
    const remaining = convertedBudget == null || totalConverted == null ? null : convertedBudget - totalConverted;
    const percentUsed =
        convertedBudget != null && convertedBudget > 0 && totalConverted != null
            ? Math.round((totalConverted / convertedBudget) * 100)
            : null;

    return {
        to,
        tripName: trip.name,
        budgetCurrencyCode: budget.currencyCode,
        categories,
        cancelledCount: expenses.length - active.length,
        expenseCount: active.length,
        spentInBudgetCurrency,
        convertedBudget,
        totalConverted,
        remaining,
        percentUsed,
    };
}

export function useConversionResults(tripId, to) {
    const [state, setState] = useState(INITIAL);

    useEffect(() => {
        if (!tripId || !to) {
            setState({ ...INITIAL, loading: false, error: "Missing conversion details — start from your trip's currency page." });
            return undefined;
        }
        if (!localStorage.getItem("token")) {
            setState({ ...INITIAL, loading: false, sessionExpired: true, error: "Please log in to view this conversion." });
            return undefined;
        }

        const controller = new AbortController();
        setState((current) => ({ ...current, loading: true, error: null }));

        (async () => {
            const [tripResult, budgetResult, expenseResult] = await Promise.allSettled([
                fetchDatabaseTrip(tripId, { signal: controller.signal }),
                fetchTripBudget(tripId, { signal: controller.signal }),
                fetchExpenses(tripId, { signal: controller.signal }),
            ]);

            if (controller.signal.aborted) return;

            const failure = [tripResult, budgetResult, expenseResult].find((result) => result.status === "rejected");
            if (failure && isAbort(failure.reason)) return;

            // Same distinction the expenses page makes: requireTripOwnership
            // 404s an unreadable trip, so a budget 404 only means "no budget"
            // when the trip itself loaded.
            const budgetError = budgetResult.status === "rejected" ? budgetResult.reason : null;
            if (budgetError?.status === 404 && tripResult.status === "fulfilled") {
                setState({ ...INITIAL, loading: false, budgetMissing: true });
                return;
            }

            if (failure) {
                setState({
                    ...INITIAL,
                    loading: false,
                    sessionExpired: failure.reason?.status === 401,
                    error: failure.reason?.message || "Could not load this conversion.",
                });
                return;
            }

            const budget = budgetResult.value;
            let rate = 1;
            let rateResult = { rate: 1, from: budget.currencyCode, to, retrievedAt: new Date().toISOString(), source: "live" };
            if (budget.currencyCode !== to) {
                try {
                    rateResult = await convertCurrency(1, budget.currencyCode, to, { signal: controller.signal });
                    rate = isUnavailable(rateResult) ? null : Number(rateResult.rate);
                } catch (error) {
                    if (isAbort(error)) return;
                    rate = null;
                    rateResult = { rate: null, from: budget.currencyCode, to, retrievedAt: null, source: "unavailable" };
                }
            }

            if (controller.signal.aborted) return;

            setState({
                ...INITIAL,
                loading: false,
                data: {
                    ...summarize({ trip: tripResult.value, budget, expenses: expenseResult.value, rate, to }),
                    rateResult,
                },
            });
        })();

        return () => controller.abort();
    }, [tripId, to]);

    return state;
}
