import { useCallback, useEffect, useState } from "react";
import AppNavbar from "../components/AppNavbar.jsx";
import CurrencySelect from "../components/CurrencySelect.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { convertCurrency } from "../api/client.js";
import { useCurrencies } from "../hooks/useCurrencies.js";
import { isUnavailable, stalenessNote } from "../lib/currency.js";

const DEFAULT_FROM = "USD";
const DEFAULT_TO = "EUR";

function describeResult(result) {
    const from = Number(result.amount).toLocaleString();
    const to = Number(result.convertedAmount).toLocaleString(undefined, { maximumFractionDigits: 2 });
    return `${from} ${result.from} = ${to} ${result.to}${stalenessNote(result)}`;
}

export default function CurrencyPage() {
    const { data: currencies, loading: currenciesLoading, error: currenciesError } = useCurrencies();
    const [amount, setAmount] = useState("1");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [status, setStatus] = useState({ state: "idle", text: "" });

    // Seed the pickers once the reference list arrives, preferring USD -> EUR
    // and falling back to whatever the table actually contains.
    useEffect(() => {
        if (!currencies.length || from) return;
        const codes = currencies.map((currency) => currency.code);
        const nextFrom = codes.includes(DEFAULT_FROM) ? DEFAULT_FROM : codes[0];
        const nextTo = codes.includes(DEFAULT_TO) && DEFAULT_TO !== nextFrom
            ? DEFAULT_TO
            : codes.find((code) => code !== nextFrom) || nextFrom;
        setFrom(nextFrom);
        setTo(nextTo);
    }, [currencies, from]);

    const convert = useCallback(
        async (nextAmount, nextFrom, nextTo, signal) => {
            if (!nextFrom || !nextTo) return;
            setStatus({ state: "loading", text: "Converting…" });
            try {
                const result = await convertCurrency(Number(nextAmount) || 0, nextFrom, nextTo, { signal });
                if (isUnavailable(result)) {
                    setStatus({ state: "unavailable", text: `No exchange rate available for ${nextFrom} → ${nextTo} right now.` });
                    return;
                }
                setStatus({ state: "ready", text: describeResult(result) });
            } catch (error) {
                if (error?.name === "AbortError") return;
                setStatus({ state: "error", text: "Could not reach the currency service. Please try again shortly." });
            }
        },
        [],
    );

    // Convert on first load and whenever the pair changes, the way the old page
    // did — the result should never be stale relative to the pickers.
    useEffect(() => {
        if (!from || !to) return undefined;
        const controller = new AbortController();
        convert(amount, from, to, controller.signal);
        return () => controller.abort();
        // amount is deliberately excluded: typing re-converts only on submit.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [from, to, convert]);

    function handleSubmit(event) {
        event.preventDefault();
        convert(amount, from, to);
    }

    function handleSwap() {
        setFrom(to);
        setTo(from);
    }

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="currency" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-2xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Currency Converter</h1>
                    <p className="mt-1 text-white/78">Check what your money is worth before you go.</p>

                    {currenciesLoading && (
                        <div className="mt-6">
                            <LoadingState message="Loading currencies…" />
                        </div>
                    )}

                    {!currenciesLoading && currenciesError && (
                        <div className="mt-6">
                            <ErrorState message={currenciesError} />
                        </div>
                    )}

                    {!currenciesLoading && !currenciesError && currencies.length > 0 && (
                        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
                            <div className="flex flex-col gap-2">
                                <label htmlFor="fromAmount" className="text-sm font-bold text-text-muted">Amount</label>
                                <input
                                    id="fromAmount"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={amount}
                                    onChange={(event) => setAmount(event.target.value)}
                                    className="h-12 rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-white outline-none focus:border-teal focus:shadow-focus"
                                />
                            </div>

                            <div className="flex items-end gap-3 max-[900px]:flex-col max-[900px]:items-stretch">
                                <CurrencySelect id="fromCurrency" label="From" value={from} currencies={currencies} onChange={setFrom} />
                                <button
                                    type="button"
                                    onClick={handleSwap}
                                    aria-label="Swap currencies"
                                    className="h-12 shrink-0 rounded-[9px] border border-white/45 px-4 text-sm font-bold text-teal hover:text-white"
                                >
                                    <i className="fa-solid fa-right-left" aria-hidden="true" /> Swap
                                </button>
                                <CurrencySelect id="toCurrency" label="To" value={to} currencies={currencies} onChange={setTo} />
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    className="rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                                >
                                    Convert
                                </button>
                            </div>

                            <p
                                aria-live="polite"
                                className={`rounded-md border border-white/20 bg-panel p-5 text-center font-heading text-xl ${
                                    status.state === "error" || status.state === "unavailable" ? "text-danger-text" : "text-white"
                                }`}
                            >
                                {status.text || "Enter an amount to convert."}
                            </p>
                        </form>
                    )}
                </section>
            </main>
        </div>
    );
}
