import { Link } from "react-router-dom";
import { useState } from "react";
import Badge from "./Badge.jsx";
import { deleteDatabaseTrip } from "../api/client.js";
import { formatDate, removeLocalTrip, tripDuration, tripStatus } from "../lib/trips.js";

const BADGE_STATUS = { coming: "upcoming", "in-progress": "progress", finished: "completed" };

export default function ManageTripCard({ trip, onDeleted }) {
    const [deleting, setDeleting] = useState(false);
    const duration = tripDuration(trip);
    const status = tripStatus(trip);

    async function handleDelete() {
        setDeleting(true);
        try {
            if (trip.tripId) await deleteDatabaseTrip(trip.tripId);
            removeLocalTrip(trip);
            onDeleted();
        } catch {
            setDeleting(false);
        }
    }

    return (
        <article className="flex flex-col gap-3 rounded-md border border-white/20 bg-panel p-5">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h3 className="font-bold">
                        {duration} {duration === 1 ? "day" : "days"} trip in {trip.destination}
                    </h3>
                    <p className="mt-1 text-sm text-white/78">
                        <time dateTime={trip.startDate}>{formatDate(trip.startDate)}</time>
                        {" – "}
                        <time dateTime={trip.endDate}>{formatDate(trip.endDate)}</time>
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                    <Badge status={BADGE_STATUS[status.key]}>{status.label}</Badge>
                    <button
                        type="button"
                        onClick={handleDelete}
                        disabled={deleting}
                        aria-label="Delete trip"
                        className="text-white/70 hover:text-danger-text disabled:opacity-50"
                    >
                        <i className="fa-regular fa-trash-can" aria-hidden="true" />
                    </button>
                </div>
            </div>
            <nav className="flex gap-4 border-t border-white/10 pt-3 text-sm font-bold text-teal">
                <Link
                    to={trip.tripId ? `/app/Itinerary?tripId=${encodeURIComponent(trip.tripId)}` : "/app/Trips"}
                    className="hover:text-white"
                >
                    Edit Itinerary
                </Link>
                <Link
                    to={trip.tripId ? `/app/Expenses?tripId=${encodeURIComponent(trip.tripId)}` : "/app/Trips"}
                    className="hover:text-white"
                >
                    Manage Budget
                </Link>
            </nav>
        </article>
    );
}
