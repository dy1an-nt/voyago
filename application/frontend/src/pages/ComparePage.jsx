import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import LoadingState from "../components/LoadingState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { API_BASE_URL, fetchDestinationSuggestions } from "../api/client.js";
import { MAX_COMPARED, useDestinationComparison } from "../hooks/useDestinationComparison.js";
import { advisoryLabel, advisoryTone, formatCoordinates, formatExchangeRate } from "../lib/destinations.js";

function Row({ label, children }) {
    return (
        <div className="border-t border-white/10 py-3">
            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">{label}</span>
            <div className="mt-1 text-sm text-white/85">{children}</div>
        </div>
    );
}

function DestinationColumn({ destination, onRemove }) {
    const coordinates = formatCoordinates(destination.latitude, destination.longitude);
    const rate = formatExchangeRate(destination.currency);
    const required = destination.healthRequirements.filter((item) => item.isRequired);
    const mapUrl = coordinates
        ? `${API_BASE_URL}/maps/static?${new URLSearchParams({ lat: destination.latitude, lon: destination.longitude, zoom: 11, width: 520, height: 260, markers: `${destination.latitude},${destination.longitude}` })}`
        : null;

    return (
        <article className="flex min-w-0 flex-1 flex-col rounded-md border border-white/20 bg-panel p-5">
            <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="break-words font-heading text-xl font-normal">{destination.name}</h2>
                    <p className="text-xs text-white/60">{destination.countryName}</p>
                </div>
                <button
                    type="button"
                    onClick={() => onRemove(destination.key)}
                    aria-label={`Remove ${destination.name} from the comparison`}
                    className="shrink-0 text-white/50 hover:text-danger-text"
                >
                    &times;
                </button>
            </header>

            <Row label="Travel advisory">
                {destination.advisoryLevel ? (
                    <span className={advisoryTone(destination.advisoryLevel)}>
                        Level {destination.advisoryLevel} — {advisoryLabel(destination.advisoryLevel)}
                    </span>
                ) : (
                    <span className="text-white/60">No advisory level on record</span>
                )}
            </Row>

            <Row label="Currency">
                {rate ? (
                    <>
                        <span className="font-bold text-teal">{destination.currency.code}</span>
                        <span className="ml-2 text-xs text-white/70">{rate}</span>
                    </>
                ) : (
                    <span className="text-white/60">
                        {destination.readinessFailed ? "Unavailable right now" : "Not on record"}
                    </span>
                )}
            </Row>

            <Row label="Health requirements">
                {destination.healthRequirements.length === 0 ? (
                    <span className="text-white/60">
                        {destination.readinessFailed ? "Unavailable right now" : "None on record"}
                    </span>
                ) : (
                    <ul className="flex flex-col gap-1.5">
                        {destination.healthRequirements.map((item) => (
                            <li key={item.healthRequirementId}>
                                <span className={item.isRequired ? "font-bold text-warn-text" : ""}>{item.requirementName}</span>
                                {item.isRequired && <span className="ml-1 text-xs text-warn-text">(required)</span>}
                                {item.sourceUrl && (
                                    <a
                                        href={item.sourceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="ml-2 text-xs text-teal hover:text-white"
                                    >
                                        Source
                                    </a>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
                {required.length > 0 && (
                    <p className="mt-2 text-xs text-white/60">
                        {required.length} required before travel.
                    </p>
                )}
            </Row>

            <Row label="Safety advisories">
                {destination.safetyAdvisories.length === 0 ? (
                    <span className="text-white/60">
                        {destination.readinessFailed ? "Unavailable right now" : "None published"}
                    </span>
                ) : (
                    <ul className="flex flex-col gap-1.5">
                        {destination.safetyAdvisories.map((item) => (
                            <li key={item.safetyAdvisoryId}>
                                <span className={advisoryTone(item.advisoryLevel)}>Level {item.advisoryLevel}</span>
                                {item.advisoryTitle ? ` — ${item.advisoryTitle}` : ""}
                                {item.sourceUrl && (
                                    <a
                                        href={item.sourceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="ml-2 text-xs text-teal hover:text-white"
                                    >
                                        Source
                                    </a>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Row>

            <Row label="Known for">{destination.locationName || <span className="text-white/60">Not on record</span>}</Row>

            <Row label="Coordinates">
                {coordinates || <span className="text-white/60">Not on record</span>}
            </Row>

            {mapUrl && (
                <Row label="Map">
                    <img src={mapUrl} alt={`Map of ${destination.name}`} className="w-full rounded-md border border-white/15" />
                    <span className="mt-1 block text-[10px] text-white/55">
                        Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="text-teal">Geoapify</a>
                        {" · "}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="text-teal">© OpenStreetMap contributors</a>
                    </span>
                </Row>
            )}

            {destination.summary && <Row label="Overview">{destination.summary}</Row>}

            {destination.readinessFailed && (
                <p className="mt-3 text-xs text-white/50">
                    Currency, health and safety details could not be loaded for this destination. The rest is shown from
                    saved data.
                </p>
            )}
        </article>
    );
}

export default function ComparePage() {
    const { destinations, status, add, remove } = useDestinationComparison();
    const [query, setQuery] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const debounceRef = useRef(null);
    const suggestRequestRef = useRef(null);

    useEffect(
        () => () => {
            clearTimeout(debounceRef.current);
            suggestRequestRef.current?.abort();
        },
        [],
    );

    function handleQueryChange(event) {
        const value = event.target.value;
        setQuery(value);
        clearTimeout(debounceRef.current);
        // Any lookup still in flight belongs to the previous query.
        suggestRequestRef.current?.abort();
        if (value.trim().length < 1) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }
        // Database-only autocomplete, same as the destination step.
        debounceRef.current = setTimeout(async () => {
            suggestRequestRef.current?.abort();
            const controller = new AbortController();
            suggestRequestRef.current = controller;
            try {
                const results = await fetchDestinationSuggestions(value.trim(), { signal: controller.signal });
                // Responses can land out of order; a superseded one must not
                // repopulate the list behind a newer keystroke.
                if (suggestRequestRef.current !== controller) return;
                setSuggestions(results);
                setShowSuggestions(results.length > 0);
            } catch (error) {
                if (error?.name === "AbortError" || suggestRequestRef.current !== controller) return;
                setSuggestions([]);
                setShowSuggestions(false);
            }
        }, 250);
    }

    async function handleAdd(name) {
        setShowSuggestions(false);
        setQuery("");
        setSuggestions([]);
        await add(name);
    }

    const atCapacity = destinations.length >= MAX_COMPARED;

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-6xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Compare destinations</h1>
                    <p className="mt-1 text-white/78">
                        Put up to {MAX_COMPARED} destinations side by side before choosing where to go.
                    </p>

                    {/* In normal flow, not an overlay: as an absolute dropdown
                        this list sat on top of the first comparison column and
                        made its source links unclickable. Capped and scrollable
                        because /destinations/search does not limit results. */}
                    <div className="mt-6 max-w-md">
                        <input
                            type="text"
                            value={query}
                            onChange={handleQueryChange}
                            disabled={atCapacity}
                            placeholder={atCapacity ? `Remove one to add another` : "Add a destination to compare"}
                            autoComplete="off"
                            aria-label="Add a destination to compare"
                            className="h-12 w-full rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-teal focus:shadow-focus disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-white/20 bg-nav-bg shadow-lg">
                                {suggestions.map((suggestion) => (
                                    <li key={suggestion.destinationId}>
                                        <button
                                            type="button"
                                            onClick={() => handleAdd(suggestion.name)}
                                            className="flex w-full flex-col items-start px-3.5 py-2 text-left hover:bg-white/10"
                                        >
                                            <span className="text-sm font-bold text-white">{suggestion.name}</span>
                                            <span className="text-xs text-white/60">
                                                {[suggestion.locationName, suggestion.countryName].filter(Boolean).join(", ")}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {status.state === "error" && (
                        <p className="mt-2 text-xs text-danger-text" role="alert">{status.message}</p>
                    )}

                    <div className="mt-6">
                        {status.state === "loading" && destinations.length === 0 && (
                            <LoadingState message="Loading destination…" />
                        )}

                        {destinations.length === 0 && status.state !== "loading" && (
                            <EmptyState message="Add a destination above to start comparing." />
                        )}

                        {destinations.length > 0 && (
                            <>
                                <div className="flex gap-5 max-[900px]:flex-col">
                                    {destinations.map((destination) => (
                                        <DestinationColumn key={destination.key} destination={destination} onRemove={remove} />
                                    ))}
                                </div>
                                {status.state === "loading" && (
                                    <p className="mt-3 text-sm text-white/70">Loading destination…</p>
                                )}
                            </>
                        )}
                    </div>

                    <div className="mt-6 flex flex-wrap gap-6">
                        <Link to="/app/Destination" className="text-sm font-bold text-teal hover:text-white">
                            Start planning a trip
                        </Link>
                        <Link to="/app/Home" className="text-sm font-bold text-teal hover:text-white">
                            Back to home
                        </Link>
                    </div>
                </section>
            </main>
        </div>
    );
}
