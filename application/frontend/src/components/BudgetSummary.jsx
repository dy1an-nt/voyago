import { money } from "../lib/expenses.js";

export default function BudgetSummary({ budget }) {
    const remaining = Number(budget.remaining);
    // The server refuses an expense that would breach the ceiling, so this is a
    // defensive read — a ceiling lowered after the fact could still show it.
    const overBudget = Number.isFinite(remaining) && remaining < 0;

    const cards = [
        { label: "Budget ceiling", value: money(budget.budgetCeiling, budget.currencyCode) },
        { label: "Amount spent", value: money(budget.spent, budget.currencyCode) },
        {
            label: "Amount remaining",
            value: money(remaining, budget.currencyCode),
            tone: overBudget ? "text-danger-text" : "text-good-text",
        },
    ];

    return (
        <section aria-label="Budget summary" className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
            {cards.map((card) => (
                <div key={card.label} className="rounded-md border border-white/20 bg-panel p-5">
                    <span className="text-xs font-bold uppercase tracking-wide text-text-muted">{card.label}</span>
                    <strong className={`mt-1 block font-heading text-2xl ${card.tone || "text-white"}`}>{card.value}</strong>
                </div>
            ))}
        </section>
    );
}
