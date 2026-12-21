import { Link } from "react-router-dom";
import Badge from "./Badge.jsx";
import { TRIP_BADGE_STATUS, formatDate, tripDuration, tripParams, tripStatus } from "../lib/trips.js";

export default function TripCard({ trip }) {
    const duration = tripDuration(trip);
    const status = tripStatus(trip);

    return (
        <Link
            to={`/app/Itinerary?${tripParams(trip)}`}
            className="flex h-[214px] flex-col justify-between rounded-md border border-white/20 bg-[linear-gradient(rgba(5,20,40,0.35),rgba(5,20,40,0.8)),url('/assets/mountains-bg.jpg')] bg-cover bg-center p-4 text-white hover:border-teal"
        >
            <span className="self-end">
                <Badge status={TRIP_BADGE_STATUS[status.key]}>{status.label}</Badge>
            </span>
            <div>
                <h3 className="font-heading text-xl">{trip.destination}</h3>
                <p className="mt-1 text-sm text-white/85">
                    {formatDate(trip.startDate)} - {formatDate(trip.endDate)}
                </p>
                <p className="mt-1 text-xs text-white/70">
                    {duration} {duration === 1 ? "day" : "days"}
                </p>
            </div>
        </Link>
    );
}
