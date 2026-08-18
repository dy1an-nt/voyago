import { useEffect, useState } from "react";
import { fetchAccommodationRecommendations } from "../api/client.js";

function currency(value, code = "USD") {
    return Number(value).toLocaleString("en-US", { style: "currency", currency: code, maximumFractionDigits: 0 });
}

function AccommodationCard({ item, selected, onSelect }) {
    const hasPrice = Number.isFinite(item.nightlyRate) && Number.isFinite(item.totalCost);
    const travelers = Math.max(1, Number(item.travelers) || 1);

    return (
        <article className={`w-full shrink-0 rounded-md border p-5 ${selected ? "border-teal bg-teal/10" : "border-white/20 bg-panel-dark"}`}>
            <h3 className="font-heading text-lg font-normal">{item.name}</h3>
            <p className="text-sm text-white/70">{item.address}</p>
            {item.imageUrl && <img src={item.imageUrl} alt={`${item.name} accommodation`} className="mt-2 h-40 w-full rounded-md object-cover" />}
            <div className="mt-2 text-sm">
                {Number.isFinite(item.rating) ? (
                    <span>
                        ★ <strong>{item.rating.toFixed(1)}</strong>{" "}
                        <small className="text-white/60">{item.reviewCount ? `(${item.reviewCount.toLocaleString()} reviews)` : "Tripadvisor rating"}</small>
                    </span>
                ) : (
                    <span className="text-white/60">Guest rating unavailable</span>
                )}
            </div>
            <p className="mt-2 text-sm text-white/78">{item.description}</p>
            <div className="mt-3 flex items-baseline justify-between">
                <span className="text-sm text-white/70">
                    {hasPrice
                        ? `${currency(item.nightlyRate, item.currency)} per traveler/night × ${travelers} × ${item.nights} night${item.nights === 1 ? "" : "s"}`
                        : "Grounded nightly price unavailable"}
                </span>
                <strong>{hasPrice ? `Total ${currency(item.totalCost, item.currency)}` : "—"}</strong>
            </div>
            <p className={`mt-1 text-xs ${item.priceDateMatched ? "text-good-text" : "text-white/50"}`}>
                {hasPrice
                    ? item.priceDateMatched
                        ? `Dates verified: ${item.priceNote}`
                        : `Current researched rate; selected dates not verified: ${item.priceNote}`
                    : "Gemini could not verify a sourced price for the selected dates."}
            </p>
            <a
                href={item.priceSourceUrl || item.propertySourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 block text-xs text-teal hover:text-white"
            >
                {hasPrice ? "View researched price source" : "View property source"}
            </a>
            <button
                type="button"
                onClick={() => onSelect(item)}
                disabled={!hasPrice}
                className="mt-3 w-full rounded-xl border border-white/45 bg-primary px-4 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
            >
                {selected ? "Selected" : hasPrice ? "Select this accommodation" : "Price required before selection"}
            </button>
        </article>
    );
}

export default function AccommodationCarousel({ tripId, travelers, onCostChange }) {
    const [status, setStatus] = useState("loading");
    const [recommendations, setRecommendations] = useState([]);
    const [disclaimer, setDisclaimer] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const [selectedId, setSelectedId] = useState(null);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        if (!localStorage.getItem("token") || !tripId) {
            setStatus(!tripId ? "no-trip" : "logged-out");
            return;
        }

        const controller = new AbortController();
        let cancelled = false;
        const resultKey = `voyagoAccommodationRecommendations:${tripId}`;

        async function load() {
            let cached = null;
            try {
                const parsed = JSON.parse(sessionStorage.getItem(resultKey) || "null");
                const cachedTravelers = Number(parsed?.travelers || parsed?.recommendations?.[0]?.travelers);
                cached = cachedTravelers === travelers ? parsed : null;
                if (!cached) sessionStorage.removeItem(resultKey);
            } catch {
                sessionStorage.removeItem(resultKey);
            }

            try {
                const result = cached || (await fetchAccommodationRecommendations(tripId, travelers, { signal: controller.signal }));
                if (cancelled) return;
                const found = Array.isArray(result.recommendations) ? result.recommendations : [];
                if (!found.length) {
                    setStatus("empty");
                    return;
                }
                setRecommendations(found);
                setDisclaimer(result.disclaimer || "Prices are estimates.");
                setStatus("ready");

                // A previously chosen stay only lives in localStorage — there is
                // no endpoint to persist a selection against the trip — so it is
                // re-matched by id against this fetch's results.
                const storageKey = `voyagoAccommodation:${tripId}`;
                try {
                    const saved = JSON.parse(localStorage.getItem(storageKey));
                    const index = found.findIndex((item) => item.accommodationId === saved?.accommodationId);
                    if (index >= 0) {
                        setSelectedId(saved.accommodationId);
                        setActiveIndex(index);
                        onCostChange({ amount: Number(saved.totalCost) || 0, status: "ready" });
                    }
                } catch {
                    localStorage.removeItem(storageKey);
                }
            } catch (error) {
                if (cancelled || error?.name === "AbortError") return;
                setErrorMessage(error?.message || "Accommodation recommendations could not be loaded.");
                setStatus("error");
            }
        }

        load();
        return () => {
            cancelled = true;
            controller.abort();
        };
        // onCostChange is a fresh callback on every parent render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tripId, travelers]);

    function handleSelect(item) {
        localStorage.setItem(`voyagoAccommodation:${tripId}`, JSON.stringify(item));
        setSelectedId(item.accommodationId);
        onCostChange({ amount: Number(item.totalCost) || 0, status: "ready" });
    }

    if (status === "logged-out") return <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-white/70">Log in to view accommodation recommendations.</div>;
    if (status === "no-trip") return <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-white/70">Trip information is unavailable.</div>;
    if (status === "loading") return <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-white/70">Finding accommodation recommendations…</div>;
    if (status === "empty") return <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-white/70">No accommodation recommendations are available right now.</div>;
    if (status === "error") return <div className="rounded-md border border-white/20 bg-panel p-5 text-sm text-danger-text">{errorMessage}</div>;

    return (
        <div className="rounded-md border border-white/20 bg-panel p-5">
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={() => setActiveIndex((current) => (current - 1 + recommendations.length) % recommendations.length)}
                    aria-label="Show previous accommodation"
                    className="shrink-0 text-white/70 hover:text-white"
                >
                    <i className="fa-solid fa-arrow-left" aria-hidden="true" />
                </button>
                <div className="flex-1 overflow-hidden">
                    <AccommodationCard item={recommendations[activeIndex]} selected={selectedId === recommendations[activeIndex].accommodationId} onSelect={handleSelect} />
                </div>
                <button
                    type="button"
                    onClick={() => setActiveIndex((current) => (current + 1) % recommendations.length)}
                    aria-label="Show next accommodation"
                    className="shrink-0 text-white/70 hover:text-white"
                >
                    <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                </button>
            </div>
            <div className="mt-3 flex justify-center gap-2">
                {recommendations.map((item, index) => (
                    <button
                        key={item.accommodationId}
                        type="button"
                        onClick={() => setActiveIndex(index)}
                        aria-label={`Show ${item.name}`}
                        aria-current={index === activeIndex}
                        className={`h-2 w-2 rounded-full ${index === activeIndex ? "bg-teal" : "bg-white/30"}`}
                    />
                ))}
            </div>
            <p className="mt-3 text-center text-xs text-white/50">{disclaimer}</p>
        </div>
    );
}
