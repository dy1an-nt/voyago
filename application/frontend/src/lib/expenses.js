// Expenses and the budget are denominated in the budget's own currency, not
// USD — unlike itinerary costs, which the local-currency context converts.
// Format against the code the API returned rather than assuming a currency.
export function money(amount, currencyCode) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return "—";
    try {
        return value.toLocaleString("en-US", {
            style: "currency",
            currency: currencyCode,
            maximumFractionDigits: 2,
        });
    } catch {
        // Intl throws on a code it does not recognise; show the digits plus the
        // code rather than dropping the amount entirely.
        return `${value.toFixed(2)} ${currencyCode}`;
    }
}

// Amounts are DECIMAL(10,2) end to end, so they arrive as strings — keep the
// two decimals rather than letting toLocaleString drop a trailing zero.
export function plainAmount(amount) {
    const value = Number(amount);
    return Number.isFinite(value)
        ? value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : "—";
}

// The API always returns convertedAmount and budgetCurrencyCode; they only
// carry new information when the expense was recorded in another currency.
export function isConverted(expense) {
    return expense.currencyCode !== expense.budgetCurrencyCode;
}

export const EXPENSE_STATUS_STYLES = {
    Estimated: "bg-info-bg text-info-text",
    Confirmed: "bg-warn-bg text-warn-text",
    Paid: "bg-good-bg text-good-text",
    Cancelled: "bg-white/10 text-white/60",
};

// Cancelled expenses are excluded from the budget's spent total server-side;
// the list dims them so the arithmetic on screen is explainable.
export function isCancelled(expense) {
    return expense.expenseStatus === "Cancelled";
}
