import { Link, useSearchParams } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import WidgetBoundary from "../components/WidgetBoundary.jsx";
import { useConversionResults } from "../hooks/useConversionResults.js";
import { formatTimestamp, money, rateLine, stalenessNote } from "../lib/currency.js";

function Shell({ children }) {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="currency" />
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <div className="w-full max-w-3xl">{children}</div>
            </main>
        </div>
    );
}

function BudgetVerdict({ data }) {
    if (data.convertedBudget == null) {
        return (
            <div className="flex items-start gap-3 rounded-md border border-white/20 bg-panel p-5">
                <i className="fa-solid fa-circle-question mt-1 text-white/60" aria-hidden="true" />
                <div>
                    <strong className="block">Exchange rate unavailable</strong>
                    <p className="text-sm text-white/70">
                        We couldn&apos;t fetch a rate for {data.budgetCurrencyCode} → {data.to} right now.
                    </p>
                </div>
            </div>
        );
    }

    const over = data.remaining < 0;
    return (
        <div
            className={`flex items-start gap-3 rounded-md border p-5 ${over ? "border-danger-border/40 bg-danger-bg" : "border-white/20 bg-panel"}`}
        >
            <i
                className={`mt-1 ${over ? "fa-solid fa-triangle-exclamation text-danger-text" : "fa-solid fa-check text-good-text"}`}
                aria-hidden="true"
            />
            <div>
                <strong className={`block ${over ? "text-danger-text" : ""}`}>
                    {over ? "Heads up — you're over budget." : "Great news! You're within budget."}
                </strong>
                <p className="text-sm text-white/70">
                    {over
                        ? `Your estimated expenses exceed your planned budget by ${money(Math.abs(data.remaining), data.to)}.`
                        : "Your estimated expenses fit within your planned budget."}
                </p>
            </div>
        </div>
    );
}

export default function ConversionResultsPage() {
    const [searchParams] = useSearchParams();
    const tripId = searchParams.get("tripId") || sessionStorage.getItem("voyagoTripId") || "";
    const to = searchParams.get("to") || "";
    const from = searchParams.get("from") || "";
    const { data, loading, error, sessionExpired, budgetMissing } = useConversionResults(tripId, to);

    const selectionHref = `/app/CurrencySelection?tripId=${encodeURIComponent(tripId)}`;

    if (loading) {
        return (
            <Shell>
                <LoadingState message="Converting your budget…" />
            </Shell>
        );
    }

    if (sessionExpired) {
        return (
            <Shell>
                <ErrorState message={error || "Your login has expired. Please log in again."} />
                <Link
                    to={`/app/LogIn?returnTo=${encodeURIComponent(`/app/ConversionResults?tripId=${tripId}&to=${to}`)}`}
                    className="mt-4 inline-block rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                >
                    Log in to continue
                </Link>
            </Shell>
        );
    }

    if (budgetMissing) {
        return (
            <Shell>
                <EmptyState message="This trip has no budget yet, so there is nothing to convert." />
                <Link to="/app/Trips" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                    Back to your trips
                </Link>
            </Shell>
        );
    }

    if (error || !data) {
        return (
            <Shell>
                <ErrorState message={error || "Could not load this conversion."} />
                <Link to={selectionHref} className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                    Choose currencies again
                </Link>
            </Shell>
        );
    }

    return (
        <Shell>
            <h1 className="font-heading text-3xl">{data.tripName}</h1>
            <p className="mt-1 text-white/78">Here&apos;s your budget in {data.to}.</p>

            {from && from !== data.budgetCurrencyCode && (
                <p className="mt-3 rounded-md border border-warn-bg bg-warn-bg/40 px-4 py-2 text-sm text-warn-text">
                    This trip&apos;s budget is held in {data.budgetCurrencyCode}, so the conversion runs from{" "}
                    {data.budgetCurrencyCode} — not the {from} you picked.
                </p>
            )}

            <div className="mt-6 flex flex-col gap-8">
                <section aria-label="Converted totals" className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
                    <div className="rounded-md border border-white/20 bg-panel p-5">
                        <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Planned budget ({data.to})</span>
                        <strong className="mt-1 block font-heading text-2xl">
                            {data.convertedBudget == null ? "—" : money(data.convertedBudget, data.to)}
                        </strong>
                    </div>
                    <div className="rounded-md border border-white/20 bg-panel p-5">
                        <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Total converted cost ({data.to})</span>
                        <strong className="mt-1 block font-heading text-2xl">
                            {data.totalConverted == null ? "—" : money(data.totalConverted, data.to)}
                        </strong>
                    </div>
                    <div className="rounded-md border border-white/20 bg-panel p-5">
                        <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Remaining ({data.to})</span>
                        <strong
                            className={`mt-1 block font-heading text-2xl ${data.remaining == null ? "" : data.remaining < 0 ? "text-danger-text" : "text-good-text"}`}
                        >
                            {data.remaining == null ? "—" : money(data.remaining, data.to)}
                        </strong>
                    </div>
                </section>

                <section aria-label="Budget used">
                    <div className="flex items-center justify-between text-sm">
                        <span className="text-text-muted">Budget used</span>
                        <span className="font-bold">{data.percentUsed == null ? "—" : `${data.percentUsed}%`}</span>
                    </div>
                    <progress
                        value={data.percentUsed == null ? 0 : Math.min(100, Math.max(0, data.percentUsed))}
                        max={100}
                        className="mt-2 h-2 w-full overflow-hidden rounded-full border-none bg-white/15 [&::-moz-progress-bar]:bg-teal [&::-webkit-progress-bar]:bg-white/15 [&::-webkit-progress-value]:bg-teal"
                    >
                        {data.percentUsed == null ? "Unavailable" : `${data.percentUsed}%`}
                    </progress>
                </section>

                <WidgetBoundary label="The budget verdict">
                    <BudgetVerdict data={data} />
                </WidgetBoundary>

                <section aria-labelledby="converted-expenses-title">
                    <h2 id="converted-expenses-title" className="font-heading text-2xl font-normal">
                        Converted expenses ({data.to})
                    </h2>
                    <div className="mt-3">
                        {data.categories.length === 0 ? (
                            <EmptyState message="No expenses recorded for this trip yet." />
                        ) : (
                            <div className="flex flex-col gap-3">
                                {data.categories.map((category) => (
                                    <article
                                        key={category.itemType}
                                        className="flex items-center justify-between gap-4 rounded-md border border-white/15 bg-panel-dark p-4"
                                    >
                                        <div className="flex items-center gap-3">
                                            <i className={`fa-solid ${category.meta.icon} text-teal`} aria-hidden="true" />
                                            <div>
                                                <strong className="block">{category.meta.label}</strong>
                                                <small className="text-white/70">
                                                    {category.count} expense{category.count === 1 ? "" : "s"}
                                                </small>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="block text-sm text-white/70">
                                                {category.singleCurrency
                                                    ? money(category.originalTotal, category.singleCurrency)
                                                    : "Mixed currencies"}
                                            </span>
                                            <strong className="block">
                                                {category.converted == null ? "—" : money(category.converted, data.to)}
                                            </strong>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                        {data.cancelledCount > 0 && (
                            <p className="mt-3 text-xs text-white/60">
                                {data.cancelledCount} cancelled expense{data.cancelledCount === 1 ? "" : "s"} excluded, matching how the
                                budget counts spending.
                            </p>
                        )}
                    </div>
                </section>

                <section aria-label="Conversion details" className="rounded-md border border-white/20 bg-panel p-5">
                    <p className="text-sm text-white/78">
                        {rateLine(data.rateResult)
                            ? `${rateLine(data.rateResult)}${stalenessNote(data.rateResult)}`
                            : "Rate unavailable"}
                    </p>
                    {/* Nothing was converted without a rate, so a "converted on"
                        time would be inventing a conversion that never ran. */}
                    {rateLine(data.rateResult) && (
                        <p className="mt-1 text-xs text-white/60">Converted on {formatTimestamp(data.rateResult.retrievedAt)}</p>
                    )}
                </section>

                <div className="flex flex-wrap gap-6">
                    <Link to={selectionHref} className="text-sm font-bold text-teal hover:text-white">
                        Convert again
                    </Link>
                    <Link
                        to={`/app/Expenses?tripId=${encodeURIComponent(tripId)}`}
                        className="text-sm font-bold text-teal hover:text-white"
                    >
                        Back to expenses
                    </Link>
                </div>
            </div>
        </Shell>
    );
}
