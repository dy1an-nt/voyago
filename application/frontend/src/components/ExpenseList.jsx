import { EXPENSE_STATUS_STYLES, isCancelled, isConverted, money, plainAmount } from "../lib/expenses.js";

function ExpenseCard({ expense, onDelete, deleting }) {
    const cancelled = isCancelled(expense);

    return (
        <article
            className={`flex items-start justify-between gap-4 rounded-md border border-white/15 bg-panel-dark p-4 ${cancelled ? "opacity-60" : ""}`}
        >
            <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-text-muted">Expense</p>
                <strong className="block break-words">{expense.description}</strong>
                <p className="mt-1 text-sm text-white/70">
                    {plainAmount(expense.amount)} {expense.currencyCode}
                    {isConverted(expense) && (
                        <span className="ml-1.5 text-xs text-white/60">
                            ≈ {money(expense.convertedAmount, expense.budgetCurrencyCode)}
                        </span>
                    )}
                </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
                <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${EXPENSE_STATUS_STYLES[expense.expenseStatus] || "bg-white/10 text-white/70"}`}
                >
                    {expense.expenseStatus}
                </span>
                <button
                    type="button"
                    onClick={() => onDelete(expense)}
                    disabled={deleting}
                    className="text-sm font-bold text-danger-text hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {deleting ? "Deleting…" : "Delete"}
                </button>
            </div>
        </article>
    );
}

export default function ExpenseList({ expenses, onDelete, deletingId }) {
    return (
        <div className="flex flex-col gap-3" aria-live="polite">
            {expenses.map((expense) => (
                <ExpenseCard
                    key={expense.expenseId}
                    expense={expense}
                    onDelete={onDelete}
                    deleting={deletingId === expense.expenseId}
                />
            ))}
        </div>
    );
}
