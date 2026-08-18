import { useMemo, useState } from "react";
import { createTravelSegment } from "../api/client.js";

export default function TravelSegmentPanel({ trip, tripId, onChanged }) {
    const stops = useMemo(() => (trip?.itinerary || []).filter((item) => item.itemType !== "Transportation"), [trip]);
    const [fromItemId, setFromItemId] = useState("");
    const [toItemId, setToItemId] = useState("");
    const [mode, setMode] = useState("Walking");
    const [status, setStatus] = useState("");

    async function handleCreate(event) {
        event.preventDefault();
        setStatus("Estimating travel time…");
        try {
            const segment = await createTravelSegment(tripId, { fromItemId, toItemId, mode });
            setStatus(`${segment.name}: ${segment.travelTimeMinutes} minutes.`);
            onChanged();
        } catch (error) {
            setStatus(error.message);
        }
    }

    if (stops.length < 2) return null;
    const option = (item) => <option key={item.itineraryItemId} value={item.itineraryItemId}>Day {item.dayNumber || "?"}: {item.name}</option>;

    return (
        <section aria-labelledby="travel-segment-title">
            <h2 id="travel-segment-title" className="font-heading text-2xl font-normal">Travel between itinerary stops</h2>
            <form onSubmit={handleCreate} className="mt-3 grid grid-cols-4 gap-3 rounded-md border border-white/15 bg-panel p-4 max-[800px]:grid-cols-1">
                <select required value={fromItemId} onChange={(event) => setFromItemId(event.target.value)} className="rounded-md border border-white/30 bg-input-bg px-3 py-2 text-sm"><option value="">From</option>{stops.map(option)}</select>
                <select required value={toItemId} onChange={(event) => setToItemId(event.target.value)} className="rounded-md border border-white/30 bg-input-bg px-3 py-2 text-sm"><option value="">To</option>{stops.map(option)}</select>
                <select value={mode} onChange={(event) => setMode(event.target.value)} className="rounded-md border border-white/30 bg-input-bg px-3 py-2 text-sm">{["Walking", "Car", "Plane"].map((value) => <option key={value}>{value}</option>)}</select>
                <button className="rounded-xl border border-white/45 bg-primary px-4 py-2 text-sm font-bold">Add travel</button>
            </form>
            {status && <p className="mt-2 text-sm text-white/70" role="status">{status}</p>}
        </section>
    );
}
