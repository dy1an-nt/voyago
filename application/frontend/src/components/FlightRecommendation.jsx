import { useEffect, useState } from "react";
import { fetchRoundTripFlight } from "../api/client.js";

const FLIGHT_RESULT_KEY = "voyagoFlightRecommendation:v5";

function isExplicitUSLocation(value) {
    return /\b\d{5}(?:-\d{4})?\b/.test(String(value || "")) || /,\s*(?:CA|California)(?:\s*,|\s|$)/i.test(String(value || ""));
}

// A U.S. origin that comes back matched to a foreign airport is a provider
// mismatch, not a recommendation — the traveler would be quoted a departure
// city they never entered.
function recommendationMatchesRequest(request, result) {
    if (!request || !result?.originPlace) return false;
    if (!isExplicitUSLocation(request.origin)) return true;
    const place = `${result.originPlace.name || ""} ${result.originPlace.subtitle || ""}`;
    return /\b(united states|usa|us)\b/i.test(place);
}

function savedTripContext(tripId) {
    if (!tripId) return {};
    try {
        return JSON.parse(localStorage.getItem(`voyagoTripContext:${tripId}`) || "{}") || {};
    } catch {
        return {};
    }
}

function buildContext(trip, saved) {
    const description = String(trip?.description || "");
    const originMatch = description.match(/\sfrom\s(.+?)\.?$/i);
    const travelerMatch = description.match(/for\s(\d+)\straveler/i);
    const displayOrigin = (saved.currentLocation || originMatch?.[1] || "").replace(/\.$/, "");
    return {
        origin: displayOrigin,
        displayOrigin,
        destination: trip?.destinations?.[0]?.city || saved.destination || "",
        departDate: String(trip?.startDate || saved.startDate || "").slice(0, 10),
        returnDate: String(trip?.endDate || saved.endDate || "").slice(0, 10),
        adults: Math.max(1, Number(saved.travelers || travelerMatch?.[1]) || 1),
    };
}

function formatMoney(amount, currency = "USD") {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function formatDateTime(value) {
    if (!value) return "Time unavailable";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

function duration(minutes) {
    const value = Number(minutes);
    if (!Number.isFinite(value)) return "Unavailable";
    return `${Math.floor(value / 60)}h ${value % 60}m`;
}

function stopsText(count) {
    const value = Number(count);
    if (!Number.isFinite(value)) return "Unavailable";
    return value === 0 ? "Non-stop" : `${value} stop${value === 1 ? "" : "s"}`;
}

export default function FlightRecommendation({ tripId, trip, onCostChange }) {
    const [state, setState] = useState({ status: "loading", message: "", result: null, context: null });

    useEffect(() => {
        const controller = new AbortController();
        let cancelled = false;

        function settle(next, amount, rowStatus) {
            if (cancelled) return;
            setState(next);
            onCostChange({ amount, status: rowStatus });
        }

        async function load() {
            const saved = savedTripContext(tripId);
            const cacheKey = tripId ? `${FLIGHT_RESULT_KEY}:${tripId}` : null;
            const cached = cacheKey ? localStorage.getItem(cacheKey) : null;
            if (cached) {
                try {
                    const prepared = JSON.parse(cached);
                    if (recommendationMatchesRequest(prepared.request, prepared.result)) {
                        settle(
                            { status: "ready", message: "", result: prepared.result, context: prepared.request },
                            Number(prepared.result.totalPrice) || 0,
                            "ready",
                        );
                        return;
                    }
                } catch {
                    // Unreadable cache entry — fall through to a fresh lookup.
                }
                localStorage.removeItem(cacheKey);
            }

            const context = buildContext(trip, saved);
            const missing = Object.entries(context).filter(([key, value]) => key !== "adults" && !value).map(([key]) => key);
            if (missing.length) {
                // Only the Flight row is unknown. Report it as unavailable and
                // let the budget owner re-total, so the rest of the table still
                // adds up instead of reading "Unavailable" everywhere.
                settle(
                    {
                        status: "error",
                        message: "Enter a current location, destination, departure date, and return date to receive a live flight recommendation.",
                        result: null,
                        context,
                    },
                    0,
                    "unavailable",
                );
                return;
            }

            try {
                const result = await fetchRoundTripFlight(context, { signal: controller.signal });
                if (!recommendationMatchesRequest(context, result)) {
                    throw new Error("The flight provider returned an airport outside the United States for this U.S. address.");
                }
                settle({ status: "ready", message: "", result, context }, Number(result.totalPrice) || 0, "ready");
            } catch (error) {
                if (error?.name === "AbortError") return;
                settle({ status: "error", message: error.message, result: null, context }, 0, "unavailable");
            }
        }

        load();
        return () => {
            cancelled = true;
            controller.abort();
        };
        // onCostChange is a fresh callback on every parent render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tripId, trip]);

    if (state.status === "loading") {
        return <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-white/70">Finding your best flight…</div>;
    }

    if (state.status === "error") {
        return (
            <div className="rounded-md border border-white/20 bg-panel p-5">
                <p className="text-sm text-danger-text">{state.message}</p>
                <p className="mt-1 text-sm text-white/70">
                    Departing from {state.context?.displayOrigin || state.context?.origin || "Not set"}
                </p>
            </div>
        );
    }

    const { result, context } = state;
    const outbound = result.outbound;
    const inbound = result.return;
    const carrier = outbound.carrier === inbound.carrier ? outbound.carrier : [outbound.carrier, inbound.carrier].filter(Boolean).join(" / ");

    return (
        <div className="rounded-md border border-white/20 bg-panel p-5">
            <p className="text-xs text-white/60">
                {result.estimated ? "Route-based round-trip estimate for your airports and dates." : "Best-priced complete round trip found for your route and dates."}
            </p>
            <div className="mt-1 flex items-baseline justify-between">
                <span className="font-bold">{carrier || "Recommended round trip"}</span>
                <span className="font-heading text-2xl">{formatMoney(result.totalPrice, result.currency)}</span>
            </div>
            <p className="mt-1 text-sm text-white/78">
                {context.displayOrigin || context.origin} to {context.destination}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3 text-sm max-[900px]:grid-cols-2">
                <div><span className="text-xs text-white/60">From</span><br />{result.originPlace.name} ({outbound.origin || result.originPlace.skyId})</div>
                <div><span className="text-xs text-white/60">To</span><br />{result.destinationPlace.name} ({outbound.destination || result.destinationPlace.skyId})</div>
                <div><span className="text-xs text-white/60">Outbound</span><br />{formatDateTime(outbound.departureTime)} – {formatDateTime(outbound.arrivalTime)}</div>
                <div><span className="text-xs text-white/60">Return</span><br />{formatDateTime(inbound.departureTime)} – {formatDateTime(inbound.arrivalTime)}</div>
                <div><span className="text-xs text-white/60">Flight time</span><br />Outbound {duration(outbound.durationMinutes)} · Return {duration(inbound.durationMinutes)}</div>
                <div><span className="text-xs text-white/60">Stops</span><br />Outbound {stopsText(outbound.stopCount)} · Return {stopsText(inbound.stopCount)}</div>
            </div>
            <p className="mt-3 text-xs text-white/50">Live fare estimate from the flight provider. Price and availability can change before booking.</p>
        </div>
    );
}
