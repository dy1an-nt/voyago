import { useState } from "react";

const PLACEHOLDER_NAME = "Preparing personalized itinerary";
const FIELD_CLASS =
    "h-12 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus";

function emptyForm(currencyCode) {
    return { description: "", amount: "", currencyCode: currencyCode || "USD", itineraryItemId: "" };
}

export default function ExpenseForm({ budgetCurrencyCode, itinerary, itineraryFailed, onSubmit }) {
    const [form, setForm] = useState(() => emptyForm(budgetCurrencyCode));
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    // Defaulting to the budget's own currency keeps the common case off the
    // exchange-rate path entirely — a write that needs a rate fails outright
    // when no rate can be resolved, rather than degrading.
    const options = itinerary.filter((item) => item.name !== PLACEHOLDER_NAME);

    function updateField(field, value) {
        setForm((current) => ({ ...current, [field]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setSubmitting(true);
        try {
            await onSubmit({
                description: form.description.trim(),
                amount: Number(form.amount),
                currencyCode: form.currencyCode.trim().toUpperCase(),
                itineraryItemId: Number(form.itineraryItemId),
            });
            setForm(emptyForm(budgetCurrencyCode));
        } catch (submitError) {
            setError(submitError.message || "This expense could not be added.");
        } finally {
            setSubmitting(false);
        }
    }

    const complete =
        form.description.trim() && Number(form.amount) > 0 && form.currencyCode.trim().length === 3 && form.itineraryItemId;

    if (options.length === 0) {
        return (
            <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-white/70">
                {itineraryFailed
                    ? "Your itinerary could not be loaded, so expenses cannot be attached to a plan right now."
                    : "Add itinerary items to this trip before recording expenses — every expense attaches to a plan."}
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-md border border-white/20 bg-panel p-5">
            <div className="flex flex-col gap-2">
                <label htmlFor="expense_description" className="text-sm font-bold text-text-muted">
                    What was this expense for?
                </label>
                <input
                    id="expense_description"
                    required
                    maxLength={255}
                    placeholder="Hotel breakfast, local transport, etc."
                    value={form.description}
                    onChange={(event) => updateField("description", event.target.value)}
                    className={FIELD_CLASS}
                />
            </div>

            <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
                <div className="flex flex-col gap-2">
                    <label htmlFor="expense_amount" className="text-sm font-bold text-text-muted">Amount</label>
                    <input
                        id="expense_amount"
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        placeholder="0.00"
                        value={form.amount}
                        onChange={(event) => updateField("amount", event.target.value)}
                        className={FIELD_CLASS}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <label htmlFor="expense_currency" className="text-sm font-bold text-text-muted">Currency</label>
                    <input
                        id="expense_currency"
                        maxLength={3}
                        required
                        placeholder="USD"
                        value={form.currencyCode}
                        onChange={(event) => updateField("currencyCode", event.target.value.toUpperCase())}
                        className={`${FIELD_CLASS} uppercase`}
                    />
                </div>
            </div>

            <div className="flex flex-col gap-2">
                <label htmlFor="expense_itinerary" className="text-sm font-bold text-text-muted">Itinerary item</label>
                <select
                    id="expense_itinerary"
                    required
                    value={form.itineraryItemId}
                    onChange={(event) => updateField("itineraryItemId", event.target.value)}
                    className={FIELD_CLASS}
                >
                    <option value="">Choose an itinerary item</option>
                    {options.map((item) => (
                        <option key={item.itineraryItemId} value={item.itineraryItemId}>
                            {item.dayNumber ? `Day ${item.dayNumber} — ${item.name}` : item.name}
                        </option>
                    ))}
                </select>
            </div>

            {error && <p className="text-sm text-danger-text" role="alert">{error}</p>}

            <div className="flex justify-end">
                <button
                    type="submit"
                    disabled={!complete || submitting}
                    className="rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {submitting ? "Adding…" : "Add expense"}
                </button>
            </div>
        </form>
    );
}
