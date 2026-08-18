import { useEffect, useState } from "react";
import { fetchDatabaseTrip, fetchNotifications, fetchTripBudget } from "../api/client.js";
import { loadTrips, tripDuration, tripStatus } from "../lib/trips.js";

// One trip's detail failing degrades that card; an abort has to keep
// propagating, or a cancelled dashboard load resolves as a half-empty one.
function nullUnlessAborted(error) {
    if (error?.name === "AbortError") throw error;
    return null;
}

// Only trips actually saved to the database (a real tripId) have budget and
// itinerary detail to fetch - trips still sitting in localStorage as an
// unsynced wizard draft are counted in the stats above but skipped here.
async function loadTripDetails(trips, signal) {
    const withTripId = trips.filter((trip) => trip.tripId);
    return Promise.all(
        withTripId.map(async (trip) => {
            const [detail, budget] = await Promise.all([
                fetchDatabaseTrip(trip.tripId, { signal }).catch(nullUnlessAborted),
                fetchTripBudget(trip.tripId, { signal }).catch(nullUnlessAborted),
            ]);
            return { trip, detail, budget };
        }),
    );
}

function buildUpcomingTrips(trips) {
    return trips
        .filter((trip) => tripStatus(trip).key === "coming")
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .slice(0, 2)
        .map((trip) => ({ trip, duration: tripDuration(trip) }));
}

function buildNextSteps(details) {
    const steps = [];
    details.forEach(({ trip, detail, budget }) => {
        if (detail && (!detail.itinerary || detail.itinerary.length === 0)) {
            steps.push(`Add itinerary items to ${trip.destination}`);
        }
        if (!budget) {
            steps.push(`Set a budget for ${trip.destination}`);
        }
    });
    return steps.slice(0, 5);
}

async function loadRecentActivity(signal) {
    try {
        const data = await fetchNotifications({ signal });
        const notifications = Array.isArray(data?.results) ? data.results : [];
        return notifications.slice(0, 3);
    } catch (error) {
        if (error?.name === "AbortError") throw error;
        // Recent Activity is a nice-to-have, not a requirement of the dashboard.
        return [];
    }
}

export function useDashboardData() {
    const [state, setState] = useState({ data: null, loading: true, error: null });

    useEffect(() => {
        const controller = new AbortController();

        if (!localStorage.getItem("token")) {
            setState({ data: null, loading: false, error: "Log in to see your personalized dashboard." });
            return;
        }

        setState({ data: null, loading: true, error: null });

        (async () => {
            try {
                const trips = await loadTrips({ signal: controller.signal });
                const statuses = trips.map((trip) => tripStatus(trip));
                const counts = {
                    finished: statuses.filter((status) => status.key === "finished").length,
                    "in-progress": statuses.filter((status) => status.key === "in-progress").length,
                    coming: statuses.filter((status) => status.key === "coming").length,
                };

                const [details, recentActivity] = await Promise.all([
                    loadTripDetails(trips, controller.signal),
                    loadRecentActivity(controller.signal),
                ]);

                const currencyCode = details.find((entry) => entry.budget)?.budget?.currencyCode;
                const totalSpent = details.reduce((sum, entry) => sum + (Number(entry.budget?.spent) || 0), 0);

                if (controller.signal.aborted) return;
                setState({
                    loading: false,
                    error: null,
                    data: {
                        totalTrips: trips.length,
                        counts,
                        progressPercent: trips.length ? Math.round((counts.finished / trips.length) * 100) : 0,
                        totalSpent,
                        currencyCode,
                        upcomingTrips: buildUpcomingTrips(trips),
                        nextSteps: buildNextSteps(details),
                        recentActivity,
                    },
                });
            } catch (error) {
                if (error?.name === "AbortError") return;
                setState({ data: null, loading: false, error: error.message });
            }
        })();

        return () => controller.abort();
    }, []);

    return state;
}
