import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import StepBar from "../components/StepBar.jsx";
import Button from "../components/Button.jsx";
import { useWizard } from "../hooks/useWizard.js";
import { fetchDestinationSuggestions, fetchPopularDestinations, fetchDestinationSummary } from "../api/client.js";
import { normalizeDestinationName, truncateToSentences } from "../utils/text.js";

const SUMMARY_MAX_CHARS = 170;
const NOTES_MAX_CHARS = 110;

const ADVISORY_LABELS = {
    1: "Exercise Normal Precautions",
    2: "Exercise Increased Caution",
    3: "Reconsider Travel",
    4: "Do Not Travel",
};

function describeAdvisory(level) {
    return ADVISORY_LABELS[level]
        ? `U.S. Department of State — Level ${level}: ${ADVISORY_LABELS[level]}`
        : "U.S. Department of State advisory not applicable.";
}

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

    const searchRef = useRef(null);
    const debounceRef = useRef(null);

    // Arriving from the navbar / home page search carries the query as ?q=.
    useEffect(() => {
        const initialQuery = new URLSearchParams(window.location.search).get("q");
        if (initialQuery) setQuery(initialQuery);
    }, []);

    async function loadSuggestions(value) {
        const results = await fetchDestinationSuggestions(value);
        if (results.length > 0) {
            setSuggestions(results);
            setSuggestionsHeader("");
            setShowSuggestions(true);
            return results;
        }
        let popular = [];
        try {
            popular = await fetchPopularDestinations();
        } catch {
            popular = [];
        }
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

        if (value.trim().length < 1) {
            setShowSuggestions(false);
            setSuggestions([]);
            return;
        }

        debounceRef.current = setTimeout(async () => {
            try {
                const results = await loadSuggestions(value.trim());
                const exact = findExactDestination(value.trim(), results);
                if (exact) chooseDestination(exact, false);
            } catch {
                setShowSuggestions(false);
                setSuggestions([]);
                setValidation("Could not load suggestions. Please make sure the backend is running.");
            }
        }, 250);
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
        try {
            const results = await loadSuggestions(query.trim());
            const exact = findExactDestination(query.trim(), results);
            if (exact) {
                chooseDestination(exact);
                navigate("/app/Budget");
                return;
            }
            setValidation("Please choose a destination from the database suggestions.");
        } catch {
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
                            className={`h-[140px] w-[140px] shrink-0 overflow-hidden rounded-full border border-white/25 bg-[#0b2135] bg-[url('/public/assets/earth-equirectangular.png')] bg-[length:900px_auto] bg-center ${spinning ? "animate-spin" : ""}`}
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

                    <div className="relative mt-6">
                        <input
                            ref={searchRef}
                            type="text"
                            value={query}
                            onChange={handleQueryChange}
                            onBlur={handleBlur}
                            placeholder="Enter Destination"
                            autoComplete="off"
                            className="h-12 w-full rounded-[9px] border border-white/50 bg-input-bg px-3.5 text-[15px] text-white outline-none placeholder:text-white/60 focus:border-teal focus:shadow-focus"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-white/20 bg-nav-bg shadow-lg">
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
                    {validation && <p className="mt-2 text-xs text-danger-text">{validation}</p>}

                    <div className="mt-4 flex items-center justify-between gap-4">
                        <Button type="button" variant="secondary" onClick={handleViewSummary}>
                            View Summary
                        </Button>
                        <Button type="button" variant="primary" onClick={handleNext} disabled={nextDisabled}>
                            NEXT
                        </Button>
                    </div>

                    <StepBar current="destination" />
                </section>
            </main>
        </div>
    );
}
