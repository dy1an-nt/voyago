import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import LoadingState from "../components/LoadingState.jsx";
import { createPackingItem, deletePackingItem, fetchPackingItems, updatePackingItem } from "../api/client.js";

export default function PackingPage() {
    const [searchParams] = useSearchParams();
    const tripId = searchParams.get("tripId") || sessionStorage.getItem("voyagoTripId") || "";
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [name, setName] = useState("");
    const [category, setCategory] = useState("Essentials");

    useEffect(() => {
        if (!tripId) {
            setLoading(false);
            setError("No trip selected.");
            return undefined;
        }
        const controller = new AbortController();
        fetchPackingItems(tripId, { signal: controller.signal })
            .then(setItems)
            .catch((requestError) => {
                if (requestError?.name !== "AbortError") setError(requestError.message);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [tripId]);

    const groups = useMemo(() => {
        const result = new Map();
        for (const item of items) {
            if (!result.has(item.category)) result.set(item.category, []);
            result.get(item.category).push(item);
        }
        return [...result.entries()].sort(([a], [b]) => a.localeCompare(b));
    }, [items]);

    async function handleAdd(event) {
        event.preventDefault();
        if (!name.trim()) return;
        setError("");
        try {
            const created = await createPackingItem(tripId, { name: name.trim(), category, isPacked: false });
            setItems((current) => [...current, created]);
            setName("");
        } catch (requestError) {
            setError(requestError.message);
        }
    }

    async function handleToggle(item) {
        try {
            const updated = await updatePackingItem(tripId, item.packingItemId, { isPacked: !item.isPacked });
            setItems((current) => current.map((entry) => entry.packingItemId === updated.packingItemId ? updated : entry));
        } catch (requestError) {
            setError(requestError.message);
        }
    }

    async function handleDelete(item) {
        try {
            await deletePackingItem(tripId, item.packingItemId);
            setItems((current) => current.filter((entry) => entry.packingItemId !== item.packingItemId));
        } catch (requestError) {
            setError(requestError.message);
        }
    }

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-3xl rounded-lg border border-glass-border bg-glass-bg p-7">
                    <h1 className="font-heading text-3xl">Packing list</h1>
                    <p className="mt-1 text-white/70">Organize what you need and mark items packed before departure.</p>

                    <form onSubmit={handleAdd} className="mt-6 grid grid-cols-[1fr_180px_auto] gap-3 max-[700px]:grid-cols-1">
                        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Add an item" className="rounded-md border border-white/30 bg-input-bg px-3 py-2" />
                        <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-md border border-white/30 bg-input-bg px-3 py-2">
                            {['Essentials', 'Clothing', 'Documents', 'Health', 'Electronics', 'Other'].map((value) => <option key={value}>{value}</option>)}
                        </select>
                        <button className="rounded-xl border border-white/45 bg-primary px-5 py-2 text-sm font-bold">Add</button>
                    </form>

                    {error && <div className="mt-4"><ErrorState message={error} /></div>}
                    {loading ? <div className="mt-6"><LoadingState message="Loading packing list…" /></div> : (
                        <div className="mt-6 flex flex-col gap-5">
                            {groups.length === 0 && <EmptyState message="No packing items yet." />}
                            {groups.map(([group, entries]) => (
                                <section key={group}>
                                    <h2 className="font-heading text-xl font-normal">{group}</h2>
                                    <div className="mt-2 flex flex-col gap-2">
                                        {entries.map((item) => (
                                            <div key={item.packingItemId} className="flex items-center gap-3 rounded-md border border-white/15 bg-panel p-3">
                                                <input type="checkbox" checked={item.isPacked} onChange={() => handleToggle(item)} aria-label={`Mark ${item.name} packed`} />
                                                <span className={`flex-1 ${item.isPacked ? "text-white/50 line-through" : ""}`}>{item.name}</span>
                                                <button type="button" onClick={() => handleDelete(item)} className="text-sm text-danger-text hover:text-white">Remove</button>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>
                    )}
                    <Link to={`/app/Itinerary?tripId=${tripId}`} className="mt-6 inline-block text-sm font-bold text-teal hover:text-white">Back to itinerary</Link>
                </section>
            </main>
        </div>
    );
}
