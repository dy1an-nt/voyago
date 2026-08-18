import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import CurrencySelect from "../components/CurrencySelect.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { convertCurrency, fetchTripBudget } from "../api/client.js";
import { useCurrencies } from "../hooks/useCurrencies.js";
import { formatUpdated, isUnavailable, rateLine } from "../lib/currency.js";

export default function CurrencySelectionPage() {
    const [searchParams] = useSearchParams();
    const tripId = searchParams.get("tripId") || sessionStorage.getItem("voyagoTripId") || "";
    const { data: currencies, loading: currenciesLoading, error: currenciesError } = useCurrencies();
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [rate, setRate] = useState({ state: "idle", text: "", updated: "" });

    // The budget only supplies the default "from" currency, so a trip without
    // one still gets a usable picker rather than a dead page.
    useEffect(() => {
        if (!tripId || !currencies.length || from) return undefined;
        const controller = new AbortController();
        const codes = currencies.map((currency) => currency.code);

        fetchTripBudget(tripId, { signal: controller.signal })
            .catch(() => null)
            .then((budget) => {
                if (controller.signal.aborted) return;
                const nextFrom = budget && codes.includes(budget.currencyCode) ? budget.currencyCode : codes[0];
                setFrom(nextFrom);
                setTo(codes.find((code) => code !== nextFrom) || nextFrom);
            });

        return () => controller.abort();
    }, [tripId, currencies, from]);

    const refreshRate = useCallback(async (nextFrom, nextTo, signal) => {
        if (!nextFrom || !nextTo) return;
        setRate({ state: "loading", text: "Loading…", updated: "" });
        try {
            const result = await convertCurrency(1, nextFrom, nextTo, { signal });
            if (isUnavailable(result)) {
                setRate({ state: "unavailable", text: `No exchange rate available for ${nextFrom} → ${nextTo}.`, updated: "" });
                return;
            }
            setRate({ state: "ready", text: rateLine(result), updated: formatUpdated(result.retrievedAt) });
        } catch (error) {
            if (error?.name === "AbortError") return;
            setRate({ state: "error", text: "Could not reach the currency service.", updated: "" });
        }
    }, []);

    useEffect(() => {
        if (!from || !to) return undefined;
        const controller = new AbortController();
        refreshRate(from, to, controller.signal);
        return () => controller.abort();
    }, [from, to, refreshRate]);

    function handleSwap() {
        setFrom(to);
        setTo(from);
    }

    const ready = Boolean(from && to);

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="currency" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-2xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Choose your currencies</h1>
                    <p className="mt-1 text-white/78">Pick the pair to convert this trip's budget and expenses into.</p>

                    {!tripId && (
                        <div className="mt-6">
                            <ErrorState message="No trip selected — start from your Trips page." />
                            <Link to="/app/Trips" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                                Back to your trips
                            </Link>
                        </div>
                    )}

                    {tripId && currenciesLoading && (
                        <div className="mt-6">
                            <LoadingState message="Loading currencies…" />
                        </div>
                    )}

                    {tripId && !currenciesLoading && currenciesError && (
                        <div className="mt-6">
                            <ErrorState message={currenciesError} />
                        </div>
                    )}

                    {tripId && !currenciesLoading && !currenciesError && ready && (
                        <div className="mt-6 flex flex-col gap-5">
                            <div className="flex items-end gap-3 max-[900px]:flex-col max-[900px]:items-stretch">
                                <CurrencySelect id="fromCurrency" label="From" value={from} currencies={currencies} onChange={setFrom} />
                                <button
                                    type="button"
                                    onClick={handleSwap}
                                    aria-label="Switch currencies"
                                    className="h-12 shrink-0 rounded-[9px] border border-white/45 px-4 text-sm font-bold text-teal hover:text-white"
                                >
                                    <i className="fa-solid fa-right-left" aria-hidden="true" /> Switch
                                </button>
                                <CurrencySelect id="toCurrency" label="To" value={to} currencies={currencies} onChange={setTo} />
                            </div>

                            <div className="rounded-md border border-white/20 bg-panel p-5">
                                <p
                                    aria-live="polite"
                                    className={`font-heading text-xl ${rate.state === "error" || rate.state === "unavailable" ? "text-danger-text" : "text-white"}`}
                                >
                                    {rate.text}
                                </p>
                                {rate.updated && <p className="mt-1 text-xs text-white/60">{rate.updated}</p>}
                                <button
                                    type="button"
                                    onClick={() => refreshRate(from, to)}
                                    disabled={rate.state === "loading"}
                                    className="mt-3 text-sm font-bold text-teal hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    Update rate
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-6">
                                <Link
                                    to={`/app/ConversionResults?tripId=${encodeURIComponent(tripId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}
                                    className="rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                                >
                                    Convert now
                                </Link>
                                <Link
                                    to={`/app/Expenses?tripId=${encodeURIComponent(tripId)}`}
                                    className="text-sm font-bold text-teal hover:text-white"
                                >
                                    Back to expenses
                                </Link>
                            </div>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
