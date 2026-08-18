import { Link } from "react-router-dom";
import { formatDate, tripParams } from "../lib/trips.js";

export default function TripCard({ trip }) {
    return (
        <Link
            to={`/app/Itinerary?${tripParams(trip)}`}
            className="flex h-[214px] flex-col justify-end rounded-md border border-white/20 bg-panel-dark p-4 text-white"
        >
            <h3 className="font-heading text-xl">{trip.destination}</h3>
            <p className="mt-1 text-sm text-white/85">
                {formatDate(trip.startDate)} - {formatDate(trip.endDate)}
            </p>
        </Link>
    );
}
