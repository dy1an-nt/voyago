import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import StepBar from "../components/StepBar.jsx";
import Button from "../components/Button.jsx";
import { useWizard } from "../hooks/useWizard.js";
import {
    fetchDestinationSuggestions,
    fetchDestinationSummary,
    fetchLiveDestinations,
    fetchPopularDestinations,
} from "../api/client.js";
import { normalizeDestinationName, truncateToSentences } from "../utils/text.js";
import { describeAdvisory } from "../lib/destinations.js";

const SUMMARY_MAX_CHARS = 170;
const NOTES_MAX_CHARS = 110;

function findExactDestination(value, destinations) {
    const normalizedValue = normalizeDestinationName(value);
    return destinations.find((destination) => normalizeDestinationName(destination.name) === normalizedValue) || null;
}

export default function DestinationPage() {
    const { destination, setDestination } = useWizard();
    const navigate = useNavigate();

    const [query, setQuery] = useState(destination || "");
    const [suggestions, setSuggestions] = useState([]);
    const [suggestionsHeader, setSuggestionsHeader] = useState("");
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [validation, setValidation] = useState("");
    const [selected, setSelected] = useState(null);
    const [summary, setSummary] = useState(null);
    const [spinning, setSpinning] = useState(false);
    // Ids that came back from the live geocoder, so those rows can be marked and
    // the OpenStreetMap attribution shown only when its data is on screen.
    const [liveIds, setLiveIds] = useState(() => new Set());
    const [live, setLive] = useState({ status: "idle", message: "", source: null });

    const searchRef = useRef(null);
    const debounceRef = useRef(null);
    const liveRequestRef = useRef(null);
    const suggestRequestRef = useRef(null);

    // Arriving from the navbar / home page search carries the query as ?q=.
    useEffect(() => {
        const initialQuery = new URLSearchParams(window.location.search).get("q");
        if (initialQuery) setQuery(initialQuery);
    }, []);

    useEffect(
        () => () => {
            liveRequestRef.current?.abort();
            suggestRequestRef.current?.abort();
        },
        [],
    );

    function startSuggestionRequest() {
        suggestRequestRef.current?.abort();
        const controller = new AbortController();
        suggestRequestRef.current = controller;
        return controller;
    }

    // Writes results only while this lookup is still the current one. Responses
    // can land out of order, so without the identity check a slow early request
    // repopulates the list behind a newer keystroke.
    async function loadSuggestions(value, controller) {
        const results = await fetchDestinationSuggestions(value, { signal: controller.signal });
        if (suggestRequestRef.current !== controller) return results;
        if (results.length > 0) {
            setSuggestions(results);
            setSuggestionsHeader("");
            setShowSuggestions(true);
            return results;
        }
        let popular = [];
        try {
            popular = await fetchPopularDestinations(5, { signal: controller.signal });
        } catch (error) {
            if (error?.name === "AbortError") throw error;
            popular = [];
        }
        if (suggestRequestRef.current !== controller) return popular;
        setSuggestions(popular);
        setSuggestionsHeader(popular.length ? `No matches for "${value}" — popular destinations:` : "");
        setShowSuggestions(popular.length > 0);
        return popular;
    }

    function handleQueryChange(event) {
        const value = event.target.value;
        setQuery(value);
        setSelected(null);
        setValidation("");
        clearTimeout(debounceRef.current);
        // The live results — and any lookup still in flight — belong to the
        // previous query. Aborting also invalidates the controller identity
        // check below, so a late response cannot repopulate the list.
        liveRequestRef.current?.abort();
        liveRequestRef.current = null;
        suggestRequestRef.current?.abort();
        setLiveIds(new Set());
        setLive({ status: "idle", message: "", source: null });

        if (value.trim().length < 1) {
            setShowSuggestions(false);
            setSuggestions([]);
            return;
        }

        debounceRef.current = setTimeout(async () => {
            const controller = startSuggestionRequest();
            try {
                const results = await loadSuggestions(value.trim(), controller);
                if (suggestRequestRef.current !== controller) return;
                const exact = findExactDestination(value.trim(), results);
                if (exact) chooseDestination(exact, false);
            } catch (error) {
                if (error?.name === "AbortError" || suggestRequestRef.current !== controller) return;
                setShowSuggestions(false);
                setSuggestions([]);
                setValidation("Could not load suggestions. Please make sure the backend is running.");
            }
        }, 250);
    }

    // Deliberate, user-triggered only: this is the one path that reaches an
    // external geocoder, so it never runs from typing.
    async function handleLiveSearch() {
        const value = query.trim();
        if (!value) {
            setValidation("Enter a place name before searching live locations.");
            searchRef.current?.focus();
            return;
        }

        liveRequestRef.current?.abort();
        const controller = new AbortController();
        liveRequestRef.current = controller;
        setLive({ status: "loading", message: "", source: null });

        try {
            const { results, source } = await fetchLiveDestinations(value, { limit: 5, signal: controller.signal });
            // A newer search, or a change to the query, superseded this one.
            if (liveRequestRef.current !== controller) return;

            // Merge on destinationId: the same place must not appear twice
            // because it was both seeded locally and returned live. Local order
            // is preserved and the server's newer copy wins on a collision.
            const merged = new Map(suggestions.map((item) => [item.destinationId, item]));
            const freshIds = new Set();
            for (const result of results) {
                if (!merged.has(result.destinationId)) freshIds.add(result.destinationId);
                merged.set(result.destinationId, result);
            }

            setSuggestions([...merged.values()]);
            setSuggestionsHeader("");
            setShowSuggestions(merged.size > 0);
            setLiveIds(new Set(results.map((result) => result.destinationId)));
            setLive({
                status: "done",
                source,
                message: results.length
                    ? `${results.length} live ${results.length === 1 ? "match" : "matches"}${freshIds.size ? `, ${freshIds.size} new` : ""}.`
                    : "No live locations matched that search.",
            });
        } catch (error) {
            if (error?.name === "AbortError" || liveRequestRef.current !== controller) return;
            setLive({ status: "error", source: null, message: error.message || "Live location search is unavailable right now." });
        }
    }

    function chooseDestination(destinationRecord, closeSuggestions = true) {
        setSelected(destinationRecord);
        setQuery(destinationRecord.name);
        setDestination(destinationRecord.name, destinationRecord.destinationId);
        setValidation("");
        if (closeSuggestions) setShowSuggestions(false);
    }

    function handleBlur() {
        window.setTimeout(() => {
            if (!query.trim()) {
                setValidation("");
                return;
            }
            if (!selected || normalizeDestinationName(selected.name) !== normalizeDestinationName(query)) {
                setValidation("Please choose a destination from the database suggestions.");
            }
        }, 150);
    }

    async function handleNext() {
        if (selected && normalizeDestinationName(selected.name) === normalizeDestinationName(query)) {
            navigate("/app/Budget");
            return;
        }
        const controller = startSuggestionRequest();
        try {
            const results = await loadSuggestions(query.trim(), controller);
            if (suggestRequestRef.current !== controller) return;
            const exact = findExactDestination(query.trim(), results);
            if (exact) {
                chooseDestination(exact);
                navigate("/app/Budget");
                return;
            }
            setValidation("Please choose a destination from the database suggestions.");
        } catch (error) {
            if (error?.name === "AbortError" || suggestRequestRef.current !== controller) return;
            setValidation("Could not connect to the destination database. Please make sure the backend is running.");
        }
    }

    async function handleViewSummary() {
        if (!query.trim()) {
            setValidation("Please choose a destination from the database suggestions.");
            searchRef.current?.focus();
            return;
        }

        let match;
        try {
            match = await fetchDestinationSummary(query.trim());
        } catch {
            setValidation("Could not connect to the destination database. Please make sure the backend is running.");
            return;
        }

        if (!match) {
            setValidation("Please choose a destination from the database suggestions.");
            searchRef.current?.focus();
            return;
        }

        setValidation(match.stale ? "Showing saved data — may be out of date." : "");
        setSummary(null);
        setSpinning(true);

        setTimeout(() => {
            setSpinning(false);
            const longitudeOffset = 142.5 - ((match.longitude + 180) / 360) * 570;
            setSummary({
                name: match.name,
                advisory: describeAdvisory(match.advisoryLevel),
                text: truncateToSentences(
                    match.summary ||
                        `${match.name} is a destination in ${match.countryName || "this region"}${match.locationName ? `, known for ${match.locationName}` : ""}.`,
                    SUMMARY_MAX_CHARS,
                ),
                notes: truncateToSentences(
                    match.readinessNotes || "Review current entry requirements, local conditions, and transportation options before traveling.",
                    NOTES_MAX_CHARS,
                ),
                backgroundPosition: `${Math.round(longitudeOffset)}px center`,
            });
        }, 1450);
    }

    const nextDisabled = !(selected && normalizeDestinationName(selected.name) === normalizeDestinationName(query));

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-3xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <h1 className="font-heading text-3xl">Choose your destination</h1>

                    <div className="mt-6 flex items-center gap-6 max-[900px]:flex-col">
                        <div
                            className={`h-[140px] w-[140px] shrink-0 overflow-hidden rounded-full border border-white/25 bg-[#0b2135] bg-[url('/assets/earth-equirectangular.png')] bg-[length:900px_auto] bg-center ${spinning ? "animate-spin" : ""}`}
                            style={summary && !spinning ? { backgroundPosition: summary.backgroundPosition } : undefined}
                            role="img"
                            aria-label="Destination globe"
                        />

                        <article className="min-h-[140px] flex-1 rounded-md border border-white/20 bg-panel p-5">
                            {!summary && !spinning && (
                                <>
                                    <h2 className="font-heading text-lg font-normal">Destination summary</h2>
                                    <p className="mt-2 text-sm text-white/70">Choose a valid destination and select View Summary.</p>
                                </>
                            )}
                            {spinning && <p className="text-sm text-white/70">Loading summary…</p>}
                            {summary && !spinning && (
                                <>
                                    <h2 className="font-heading text-lg font-normal">{summary.name}</h2>
                                    <p className="mt-1 text-xs font-bold text-teal">{summary.advisory}</p>
                                    <p className="mt-2 text-sm text-white/85">{summary.text}</p>
                                    <p className="mt-2 text-xs text-white/60">{summary.notes}</p>
                                </>
                            )}
                        </article>
                    </div>

                    {/* Deliberately in normal flow rather than absolutely
                        positioned: as an overlay this list covered the
                        "Search live locations" button, so a pointer click
                        aimed at the button selected the first suggestion
                        instead. Pushing the actions down cannot do that. */}
                    <div className="mt-6">
                        <input
                            ref={searchRef}
                            type="text"
                            value={query}
                            onChange={handleQueryChange}
                            onBlur={handleBlur}
                            onKeyDown={(event) => {
                                if (event.key !== "Enter") return;
                                event.preventDefault();
                                handleLiveSearch();
                            }}
                            placeholder="Enter Destination"
                            autoComplete="off"
                            className="h-12 w-full rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-teal focus:shadow-focus"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-white/20 bg-nav-bg shadow-lg">
                                {suggestionsHeader && (
                                    <li className="px-3.5 py-2 text-xs font-bold text-white/60">{suggestionsHeader}</li>
                                )}
                                {suggestions.map((suggestion) => (
                                    <li key={suggestion.destinationId}>
                                        <button
                                            type="button"
                                            onClick={() => chooseDestination(suggestion)}
                                            className="flex w-full flex-col items-start px-3.5 py-2 text-left hover:bg-white/10"
                                        >
                                            <span className="flex items-center gap-2 text-sm font-bold text-white">
                                                {suggestion.name}
                                                {liveIds.has(suggestion.destinationId) && (
                                                    <span className="rounded-full bg-teal/20 px-2 py-0.5 text-[10px] font-bold uppercase text-teal">
                                                        Live
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-xs text-white/60">
                                                {[suggestion.locationName, suggestion.countryName].filter(Boolean).join(", ")}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    {validation && <p className="mt-2 text-xs text-danger-text">{validation}</p>}

                    <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={handleLiveSearch}
                            disabled={live.status === "loading"}
                            className="rounded-xl border border-white/45 px-4 py-2 text-sm font-bold text-teal hover:border-teal disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <i className="fa-solid fa-globe" aria-hidden="true" />{" "}
                            {live.status === "loading" ? "Searching live locations…" : "Search live locations"}
                        </button>
                        {live.status === "done" && (
                            <span className="text-xs text-white/60">
                                {live.message}
                                {live.source === "cache" && " (from a recent lookup)"}
                            </span>
                        )}
                        {live.status === "error" && (
                            <span className="text-xs text-danger-text" role="alert">{live.message}</span>
                        )}
                    </div>

                    {/* Required wherever geocoded results are shown: they are
                        derived from OpenStreetMap data. */}
                    {liveIds.size > 0 && (
                        <p className="mt-2 text-xs text-white/50">
                            Live location results ©{" "}
                            <a
                                href="https://www.openstreetmap.org/copyright"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:text-teal"
                            >
                                OpenStreetMap
                            </a>{" "}
                            contributors.
                        </p>
                    )}

                    <div className="mt-4 flex items-center justify-between gap-4">
                        <Button type="button" variant="secondary" onClick={handleViewSummary}>
                            View Summary
                        </Button>
                        <Button type="button" variant="primary" onClick={handleNext} disabled={nextDisabled}>
                            NEXT
                        </Button>
                    </div>

                    <p className="mt-4 text-sm">
                        <Link to="/app/Compare" className="font-bold text-teal hover:text-white">
                            Compare destinations side by side
                        </Link>
                    </p>

                    <StepBar current="destination" />
                </section>
            </main>
        </div>
    );
}
