import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL, createItineraryItem, fetchDestinationPlaces } from "../api/client.js";

const TYPES = ["All", "Attraction", "Food Stop", "Shop", "Accommodation"];

export default function TripPlacesPanel({ trip, tripId, onChanged }) {
    const destination = trip?.destinations?.[0];
    const [places, setPlaces] = useState([]);
    const [type, setType] = useState("All");
    const [status, setStatus] = useState("");

    useEffect(() => {
        if (!destination?.destinationId) return undefined;
        const controller = new AbortController();
        fetchDestinationPlaces(destination.destinationId, { type, signal: controller.signal })
            .then((result) => setPlaces(result.results || []))
            .catch((error) => {
                if (error?.name !== "AbortError") setStatus(error.message);
            });
        return () => controller.abort();
    }, [destination?.destinationId, type]);

    const mapUrl = useMemo(() => {
        if (destination?.latitude == null || destination?.longitude == null) return null;
        const params = new URLSearchParams({
            lat: destination.latitude,
            lon: destination.longitude,
            zoom: "12",
            width: "800",
            height: "420",
        });
        const markers = places.filter((place) => place.latitude != null && place.longitude != null).slice(0, 10);
        if (markers.length) params.set("markers", markers.map((place) => `${place.latitude},${place.longitude}`).join("|"));
        return `${API_BASE_URL}/maps/static?${params}`;
    }, [destination, places]);

    async function loadLive() {
        setStatus("Searching nearby places…");
        try {
            const result = await fetchDestinationPlaces(destination.destinationId, { type, live: true });
            setPlaces(result.results || []);
            setStatus(result.source === "live" ? "Nearby places refreshed." : "Showing saved places while the provider is unavailable.");
        } catch (error) {
            setStatus(error.message);
        }
    }

    async function addPlace(place) {
        setStatus(`Adding ${place.name}…`);
        try {
            await createItineraryItem(tripId, {
                name: place.name,
                itemType: place.poiType,
                description: place.description,
                dayNumber: 1,
                locationName: destination.city,
                address: place.address,
                destinationId: destination.destinationId,
                poiId: place.poiId,
            });
            setStatus(`${place.name} was added to day 1.`);
            onChanged();
        } catch (error) {
            setStatus(error.message);
        }
    }

    if (!destination) return null;

    return (
        <section aria-labelledby="places-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 id="places-title" className="font-heading text-2xl font-normal">Places near {destination.city}</h2>
                    <p className="text-xs text-white/60">Saved results load first. Live search runs only when requested.</p>
                </div>
                <div className="flex gap-2">
                    <select value={type} onChange={(event) => setType(event.target.value)} className="rounded-md border border-white/30 bg-input-bg px-3 py-2 text-sm">
                        {TYPES.map((value) => <option key={value}>{value}</option>)}
                    </select>
                    <button type="button" onClick={loadLive} className="rounded-xl border border-white/45 bg-primary px-4 py-2 text-sm font-bold">Search live</button>
                </div>
            </div>

            {mapUrl && (
                <div className="mt-3 overflow-hidden rounded-md border border-white/20 bg-panel">
                    <img src={mapUrl} alt={`Map of places near ${destination.city}`} className="h-auto w-full" />
                    <p className="px-3 py-2 text-[11px] text-white/60">
                        Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="text-teal">Geoapify</a>
                        {" · "}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="text-teal">© OpenStreetMap contributors</a>
                    </p>
                </div>
            )}

            <div className="mt-3 grid grid-cols-2 gap-3 max-[700px]:grid-cols-1">
                {places.slice(0, 12).map((place) => (
                    <article key={place.poiId} className="rounded-md border border-white/15 bg-panel-dark p-3">
                        <span className="text-xs font-bold uppercase text-teal">{place.poiType}</span>
                        <strong className="block">{place.name}</strong>
                        <p className="text-xs text-white/60">{place.address}</p>
                        <button type="button" onClick={() => addPlace(place)} className="mt-2 text-sm font-bold text-teal hover:text-white">Add to itinerary</button>
                    </article>
                ))}
            </div>
            {status && <p className="mt-2 text-sm text-white/70" role="status">{status}</p>}
        </section>
    );
}
