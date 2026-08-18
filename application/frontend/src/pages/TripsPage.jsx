import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import TripCard from "../components/TripCard.jsx";
import ManageTripCard from "../components/ManageTripCard.jsx";
import LoadingState from "../components/LoadingState.jsx";
import { useTrips } from "../hooks/useTrips.js";

export default function TripsPage() {
    const { data: trips, loading, refetch } = useTrips();

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="trips" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-6xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <p className="mb-4 text-sm font-bold text-white/85">
                        Home <span className="mx-2 text-white/50">&gt;</span> Trips <span className="mx-2 text-white/50">&gt;</span>
                    </p>
                    <h1 className="font-heading text-4xl">My Trips</h1>
                    <p className="mt-2 text-white/78">View and manage every trip you've planned in VoyaGo.</p>

                    {loading ? (
                        <div className="mt-6">
                            <LoadingState message="Loading trips…" />
                        </div>
                    ) : (
                        <div className="mt-6 grid grid-cols-3 gap-5 max-[900px]:grid-cols-1">
                            {(trips ?? []).length === 0 && (
                                <Link
                                    to="/app/Destination"
                                    className="flex h-[214px] items-center justify-center rounded-md border-2 border-dashed border-white/35 bg-panel-dark p-4 text-center text-white/85"
                                >
                                    No trips yet. Create your first trip.
                                </Link>
                            )}
                            {(trips ?? []).map((trip) => (
                                <TripCard key={trip.id} trip={trip} />
                            ))}
                            <Link
                                to="/app/Destination"
                                className="flex h-[214px] flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-white/45 bg-panel-dark text-white hover:border-teal"
                            >
                                <i className="fa-solid fa-plus text-2xl" aria-hidden="true" />
                                <span className="font-bold">Create New Trip</span>
                            </Link>
                        </div>
                    )}

                    <div className="my-8 h-px bg-white/15" />

                    <section aria-labelledby="manage_trips_title">
                        <h2 id="manage_trips_title" className="font-heading text-2xl font-normal">
                            Manage Trips
                        </h2>
                        <p className="mt-1 text-white/78">Review and update your saved itineraries.</p>

                        {!loading && (trips ?? []).length === 0 && (
                            <Link to="/app/Destination" className="mt-4 block text-teal hover:text-white">
                                No trips yet. Create your first trip.
                            </Link>
                        )}

                        {!loading && (trips ?? []).length > 0 && (
                            <div className="mt-4 flex flex-col gap-3">
                                {trips.map((trip) => (
                                    <ManageTripCard key={trip.id} trip={trip} onDeleted={refetch} />
                                ))}
                            </div>
                        )}
                    </section>
                </section>
            </main>
        </div>
    );
}
