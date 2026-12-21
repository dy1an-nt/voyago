import { useEffect, useMemo, useRef, useState } from "react";
import { deleteItineraryItem, requestReplacementCandidates, updateItineraryItem } from "../api/client.js";
import { PERIODS, createReplacementPayload, itemCost, itemType, money, periodFor } from "../lib/itinerary.js";
import LoadingState from "./LoadingState.jsx";
import EmptyState from "./EmptyState.jsx";
import ErrorState from "./ErrorState.jsx";
import LocalMoney from "./LocalMoney.jsx";

const PLACEHOLDER_NAME = "Preparing personalized itinerary";

function ItemCard({ item, travelers, onRemove }) {
    const removable = itemType(item) !== "accommodation";
    const kind = item.itemType === "Food Stop" ? "Meal" : item.itemType;
    const description = String(item.description || "Personalized recommendation").replace(/ Estimated cost:.*$/, "");
    const cost = itemCost(item);

    return (
        <div className="relative flex items-start justify-between gap-3 rounded-md border border-white/15 bg-panel-dark p-4 pr-10">
            {removable && (
                <button
                    type="button"
                    onClick={() => onRemove(item)}
                    aria-label={`Remove ${item.name}`}
                    className="absolute right-3 top-3 leading-none text-white/50 hover:text-danger-text"
                >
                    &times;
                </button>
            )}
            <div>
                <span className="text-xs font-bold uppercase tracking-wide text-teal">{kind}</span>
                <strong className="block">{item.name}</strong>
                <small className="text-white/70">{description}</small>
                {item.itemType === "Transportation" && item.travelTimeMinutes != null && (
                    <small className="mt-1 block font-bold text-teal">{item.travelTimeMinutes} minutes</small>
                )}
            </div>
            {removable && (
                <b className="shrink-0 whitespace-nowrap text-right">
                    {cost ? (
                        <>
                            <LocalMoney formattedUsd={money(cost * travelers)} usd={cost * travelers} />
                            <small className="block text-xs font-normal text-white/60">
                                {travelers > 1 ? `total for ${travelers} travelers` : "per traveler"}
                            </small>
                        </>
                    ) : (
                        "Free"
                    )}
                </b>
            )}
        </div>
    );
}

// The slot is a staged change, not a deletion: the row is still in the database
// and Undo restores it. Only "Remove permanently" calls DELETE, and the wording
// here must not claim otherwise before that request succeeds.
function EmptySlot({ item, onUndo, onReplace, onRemovePermanently, deleting, error }) {
    const label = itemType(item) === "meal" ? "meal" : "activity";
    return (
        <div className="flex flex-col gap-2 rounded-md border border-dashed border-white/25 bg-panel-dark p-4">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <strong className="block">{label[0].toUpperCase() + label.slice(1)} set aside</strong>
                    <small className="text-white/70">
                        Still saved to your trip. Choose what you would like to do with this open time.
                    </small>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-3">
                    <button
                        type="button"
                        onClick={onUndo}
                        disabled={deleting}
                        className="text-sm font-bold text-teal hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Undo
                    </button>
                    <button
                        type="button"
                        onClick={onReplace}
                        disabled={deleting}
                        className="text-sm font-bold text-teal hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Replace with something else
                    </button>
                    <button
                        type="button"
                        onClick={onRemovePermanently}
                        disabled={deleting}
                        className="text-sm font-bold text-danger-text hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {deleting ? "Removing…" : "Remove permanently"}
                    </button>
                </div>
            </div>
            {error && <p className="text-sm text-danger-text" role="alert">{error}</p>}
        </div>
    );
}

export default function ItineraryList({ trip, tripId, travelers, progress, onCostsChange }) {
    const [items, setItems] = useState([]);
    const [removedItem, setRemovedItem] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [candidates, setCandidates] = useState([]);
    const [modalStatus, setModalStatus] = useState("");
    const [selectedCandidate, setSelectedCandidate] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");
    const dialogRef = useRef(null);

    useEffect(() => {
        // The placeholder row exists only so the trip can be created before its
        // daily plans are generated; it is never shown to the traveler.
        setItems((Array.isArray(trip?.itinerary) ? trip.itinerary : []).filter((item) => item.name !== PLACEHOLDER_NAME));
        setRemovedItem(null);
        setDeleteError("");
    }, [trip]);

    useEffect(() => {
        const activities = travelers * items.filter((item) => itemType(item) === "activity").reduce((sum, item) => sum + itemCost(item), 0);
        const food = travelers * items.filter((item) => itemType(item) === "meal").reduce((sum, item) => sum + itemCost(item), 0);
        onCostsChange({ activities, food });
        // onCostsChange is a fresh function each render from the parent; only re-run when the items/travelers actually change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items, travelers]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (modalOpen && !dialog.open) dialog.showModal();
        if (!modalOpen && dialog.open) dialog.close();
    }, [modalOpen]);

    // The removed item keeps its own day and period bucket so the open slot is
    // offered where the plan actually has a gap, not appended at the end.
    const days = useMemo(() => {
        const map = new Map();
        const push = (entry) => {
            const day = entry.item.dayNumber || 1;
            if (!map.has(day)) map.set(day, []);
            map.get(day).push(entry);
        };
        items.forEach((item) => push({ kind: "item", item }));
        if (removedItem) push({ kind: "empty", item: removedItem });
        return [...map.entries()].sort(([a], [b]) => a - b);
    }, [items, removedItem]);

    function handleRemove(item) {
        if (removedItem) return;
        setRemovedItem(item);
        setDeleteError("");
        setItems((current) => current.filter((entry) => entry !== item));
    }

    function handleUndo() {
        if (!removedItem || deleting) return;
        setItems((current) => [...current, removedItem]);
        setRemovedItem(null);
        setDeleteError("");
    }

    // The only path that actually deletes the row. removedItem is cleared - and
    // the slot with its Undo dropped - only once the API confirms, so a failed
    // request leaves the item staged and still recoverable.
    async function handleRemovePermanently() {
        if (!removedItem || deleting) return;
        setDeleting(true);
        setDeleteError("");
        try {
            await deleteItineraryItem(tripId, removedItem.itineraryItemId);
            setRemovedItem(null);
        } catch (error) {
            setDeleteError(error.message || "This item could not be removed. It is still saved to your trip.");
        } finally {
            setDeleting(false);
        }
    }

    async function handleOpenReplace() {
        if (!removedItem) return;
        setModalOpen(true);
        setSelectedCandidate(null);
        setCandidates([]);
        setModalStatus("Finding replacement choices…");
        try {
            const result = await requestReplacementCandidates(tripId, {
                dayNumber: removedItem.dayNumber,
                period: periodFor(removedItem),
                type: itemType(removedItem),
                exclude: items.map((entry) => entry.name).concat(removedItem.name),
            });
            const found = Array.isArray(result.candidates) ? result.candidates : [];
            setCandidates(found);
            setModalStatus(found.length ? "Select one option, then customize your itinerary." : "No alternatives are available right now.");
        } catch (error) {
            setModalStatus(error.message);
        }
    }

    async function handleConfirmReplace() {
        if (!selectedCandidate || !removedItem) return;
        setModalStatus("Updating your itinerary…");
        try {
            const saved = await updateItineraryItem(tripId, removedItem.itineraryItemId, createReplacementPayload(removedItem, selectedCandidate));
            setItems((current) => [...current, saved]);
            setRemovedItem(null);
            setModalOpen(false);
        } catch (error) {
            setModalStatus(error.message);
        }
    }

    if (progress?.status === "running") {
        return <LoadingState message={progress.message || "Preparing your daily plans…"} />;
    }
    if (items.length === 0 && !removedItem) {
        return progress?.status === "error" ? (
            <ErrorState message={progress.message} />
        ) : (
            <EmptyState message="No itinerary items yet for this trip." />
        );
    }

    return (
        <>
            {progress?.status === "error" && (
                <div className="mb-4">
                    <ErrorState message={progress.message} />
                </div>
            )}
            <div className="flex flex-col gap-6">
                {days.map(([dayNumber, entries]) => (
                    <div key={dayNumber}>
                        <h3 className="font-heading text-lg font-normal">Day {dayNumber}</h3>
                        <div className="mt-2 flex flex-col gap-4">
                            {PERIODS.map((periodName) => {
                                const periodEntries = entries
                                    .filter((entry) => periodFor(entry.item) === periodName)
                                    .sort((a, b) => (a.item.itemType === "Food Stop") - (b.item.itemType === "Food Stop"));
                                if (!periodEntries.length) return null;
                                return (
                                    <div key={periodName}>
                                        <p className="text-xs font-bold uppercase tracking-wide text-white/60">{periodName}</p>
                                        <div className="mt-2 flex flex-col gap-2">
                                            {periodEntries.map((entry) =>
                                                entry.kind === "empty" ? (
                                                    <EmptySlot
                                                        key={`empty-${entry.item.itineraryItemId}`}
                                                        item={entry.item}
                                                        onUndo={handleUndo}
                                                        onReplace={handleOpenReplace}
                                                        onRemovePermanently={handleRemovePermanently}
                                                        deleting={deleting}
                                                        error={deleteError}
                                                    />
                                                ) : (
                                                    <ItemCard
                                                        key={entry.item.itineraryItemId}
                                                        item={entry.item}
                                                        travelers={travelers}
                                                        onRemove={handleRemove}
                                                    />
                                                ),
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

            <dialog
                ref={dialogRef}
                onClose={() => setModalOpen(false)}
                className="w-full max-w-md rounded-lg border border-glass-border bg-nav-bg p-6 text-white backdrop:bg-black/60"
            >
                <div className="flex items-center justify-between">
                    <h2 className="font-heading text-xl">Choose a new plan</h2>
                    <button type="button" onClick={() => setModalOpen(false)} aria-label="Close" className="text-white/60 hover:text-white">
                        &times;
                    </button>
                </div>
                <p className="mt-2 text-sm text-white/78">{modalStatus}</p>
                <div className="mt-4 flex flex-col gap-2">
                    {/* Candidates are generated suggestions, not stored rows — they carry
                        no id, and the backend guarantees eight distinct titles. */}
                    {candidates.map((candidate) => (
                        <button
                            key={candidate.title}
                            type="button"
                            onClick={() => setSelectedCandidate(candidate)}
                            className={`rounded-md border p-3 text-left ${selectedCandidate === candidate ? "border-teal bg-teal/15" : "border-white/20 bg-panel-dark"}`}
                        >
                            <strong className="block">{candidate.title}</strong>
                            <span className="text-sm text-white/70">{candidate.description}</span>
                            <b className="mt-1 block">
                                <LocalMoney formattedUsd={money(candidate.estimatedCost)} usd={candidate.estimatedCost} />
                            </b>
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={handleConfirmReplace}
                    disabled={!selectedCandidate}
                    className="mt-4 w-full rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Customize Itinerary
                </button>
            </dialog>
        </>
    );
}
