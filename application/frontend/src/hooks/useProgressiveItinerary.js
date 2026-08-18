import { useEffect, useState } from "react";
import {
    createItineraryItems,
    deleteItineraryItem,
    fetchDatabaseTrip,
    requestTripRecommendations,
} from "../api/client.js";
import { recommendationToItem } from "../lib/itinerary.js";

const JOB_KEY = "voyagoProgressiveItineraryJob";
const PLACEHOLDER_NAME = "Preparing personalized itinerary";
// Matches the backend's /itinerary/bulk cap of 1-100 items per request; a long
// trip generates more slots than that in one go.
const BULK_ITEM_LIMIT = 100;

// The build writes rows to the database, so it must run exactly once per trip
// even though StrictMode invokes effects twice in development. A second effect
// run attaches to the promise the first one started rather than bailing out —
// bailing would leave the page showing "preparing" forever, because the run
// that owns the promise is the one whose cleanup already fired.
const jobs = new Map();

// Written by the loading page once the trip exists, read by the itinerary page
// to finish generating the daily plans.
export function saveProgressiveItineraryJob(job) {
    sessionStorage.setItem(JOB_KEY, JSON.stringify(job));
}

export function readProgressiveItineraryJob() {
    try {
        return JSON.parse(sessionStorage.getItem(JOB_KEY) || "null");
    } catch {
        return null;
    }
}

function chunk(array, size) {
    const chunks = [];
    for (let index = 0; index < array.length; index += size) {
        chunks.push(array.slice(index, index + size));
    }
    return chunks;
}

// Undoes only the rows this run created. Each /itinerary/bulk call is
// transactional server-side, so a failed batch leaves nothing behind — but
// batches that already succeeded are committed, and without this a reload
// would find a half-generated schedule and accept it as finished. Ids come
// from the create responses, so pre-existing rows are never touched.
// Best-effort: returns how many could not be removed.
async function rollbackCreatedItems(tripId, createdIds) {
    let unremoved = 0;
    for (const itemId of createdIds) {
        try {
            await deleteItineraryItem(tripId, itemId);
        } catch {
            unremoved += 1;
        }
    }
    return unremoved;
}

async function populate(job, onProgress) {
    const { tripId, context, placeholderId } = job;
    const existing = await fetchDatabaseTrip(tripId);
    const completed = (existing.itinerary || []).filter(
        (item) => item.itineraryItemId !== placeholderId && item.name !== PLACEHOLDER_NAME,
    );
    // Re-opening an already-built trip must not generate a second itinerary.
    if (completed.length) {
        if (placeholderId) await deleteItineraryItem(tripId, placeholderId).catch(() => {});
        return { model: null };
    }

    onProgress("Finding specific places and restaurants...");
    const result = await requestTripRecommendations(tripId);
    const recommendations = Array.isArray(result.recommendations) ? result.recommendations : [];
    // The backend substitutes its own non-AI plan when Gemini times out or
    // returns an unusable schedule, so an empty list here means both paths
    // failed - not that AI is simply off.
    if (!result.available && recommendations.length === 0) {
        throw new Error(result.message || "Personalized recommendations are unavailable right now.");
    }
    if (recommendations.length === 0) {
        throw new Error("No usable daily plans were returned for this trip.");
    }

    onProgress("Adding your detailed daily plans...");
    const items = recommendations.map((recommendation) => recommendationToItem(recommendation, context));
    const createdIds = [];
    try {
        for (const batch of chunk(items, BULK_ITEM_LIMIT)) {
            const created = await createItineraryItems(tripId, batch);
            for (const row of Array.isArray(created) ? created : []) {
                if (row?.itineraryItemId != null) createdIds.push(row.itineraryItemId);
            }
        }
    } catch (error) {
        const unremoved = await rollbackCreatedItems(tripId, createdIds);
        // The placeholder and the session job are left in place on purpose so
        // the guard above still recognises this trip as unbuilt and a reload
        // retries the whole run. The original failure is rethrown unchanged —
        // it carries the status callers branch on — with the cleanup shortfall
        // attached rather than substituted.
        if (unremoved > 0) error.rollbackIncomplete = unremoved;
        throw error;
    }
    // Only once every batch is committed does the placeholder go away.
    if (placeholderId) await deleteItineraryItem(tripId, placeholderId).catch(() => {});

    const model = result.model || "Gemini";
    sessionStorage.setItem("voyagoRecommendationModel", model);
    return { model };
}

// Picks up the job the loading page left behind and finishes generating the
// daily plans while the itinerary page is already on screen. The trip itself
// is created before the redirect, so everything except the day-by-day list
// renders immediately - this only fills in the days.
export function useProgressiveItinerary(tripId, onComplete) {
    const [state, setState] = useState({ status: "idle", message: "", model: null });

    useEffect(() => {
        const job = readProgressiveItineraryJob();
        if (!tripId || !job || String(job.tripId) !== String(tripId)) return undefined;

        const key = String(tripId);
        let record = jobs.get(key);
        if (!record) {
            record = { notified: false };
            record.promise = populate(job, (message) => setState((current) => ({ ...current, message })));
            jobs.set(key, record);
        }

        setState({ status: "running", message: "Finding specific activities and restaurants…", model: null });

        record.promise
            .then(({ model }) => {
                sessionStorage.removeItem(JOB_KEY);
                setState({ status: "complete", message: "", model });
                // One refetch per build, however many effect runs attached to it.
                if (!record.notified) {
                    record.notified = true;
                    onComplete();
                }
            })
            .catch((error) => {
                // The job stays in sessionStorage so a reload can retry it.
                setState({ status: "error", message: error.message || "Daily-plan generation could not finish.", model: null });
            })
            .finally(() => jobs.delete(key));

        // No cleanup: the request is deliberately left running, because
        // abandoning it mid-build would leave the trip holding a placeholder
        // and no daily plans at all.
        return undefined;
        // onComplete is a fresh callback on every parent render; re-running on it
        // would restart the build.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tripId]);

    return state;
}
