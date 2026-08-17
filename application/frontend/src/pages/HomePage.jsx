import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import TripCard from "../components/TripCard.jsx";
import LoadingState from "../components/LoadingState.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { useTrips } from "../hooks/useTrips.js";

const QUICK_ACCESS = [
    {
        key: "create",
        icon: "fa-plane",
        title: "Create Trip",
        body: "Start planning a new travel experience.",
        href: "/Destination.html",
    },
    {
        key: "expenses",
        icon: "fa-receipt",
        title: "Track Expenses",
        body: "Record spending against your budget.",
        href: "/Trips.html",
    },
    {
        key: "currency",
        icon: "fa-money-bill-transfer",
        title: "Convert Currency",
        body: "Check travel costs in another currency.",
        href: "/Currency.html",
    },
    {
        key: "notifications",
        icon: "fa-bell",
        title: "Notifications",
        body: "View shared trips, documents, and updates.",
        href: "/Notifications.html",
    },
];

export default function HomePage() {
    const { user } = useAuth();
    const { data: trips, loading } = useTrips();

    const displayName = user?.name || user?.username || user?.email || "Traveler";

    // EnterExpenses needs a tripId, so point the shortcut at the most recent
    // real trip; otherwise leave it on Trips.html (mirrors tripList.js).
    const mostRecentTripId = trips?.find((trip) => trip.tripId)?.tripId;
    const expensesHref = mostRecentTripId
        ? `/EnterExpenses.html?tripId=${encodeURIComponent(mostRecentTripId)}`
        : "/Trips.html";

    const previewTrips = (trips ?? []).filter((trip) => trip.destination && trip.startDate && trip.endDate).slice(0, 2);

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="home" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-6xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <p className="mb-4 text-sm font-bold text-white/85">
                        Home <span className="mx-2 text-white/50">&gt;</span>
                    </p>

                    <h1 className="font-heading text-4xl leading-tight">
                        Welcome Back,
                        <br />
                        <span className="text-teal">{displayName}</span>
                    </h1>
                    <p className="mt-3 text-white/85">Where will your next journey take you?</p>
                    <p className="mt-1 text-white/70">
                        Plan trips, manage your budget, organize itineraries, and explore destinations all in
                        one place.
                    </p>

                    <h2 className="mt-8 font-heading text-2xl font-normal">Quick Access</h2>
                    <div className="mt-4 grid grid-cols-4 gap-5 max-[900px]:grid-cols-1">
                        {QUICK_ACCESS.map((card) => (
                            <a
                                key={card.key}
                                href={card.key === "expenses" ? expensesHref : card.href}
                                className="flex flex-col gap-3 rounded-md border border-white/20 bg-panel p-5 hover:border-teal/50"
                            >
                                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-panel-dark text-teal">
                                    <i className={`fa-solid ${card.icon}`} aria-hidden="true" />
                                </span>
                                <h3 className="font-heading text-lg font-normal">{card.title}</h3>
                                <p className="text-sm text-white/78">{card.body}</p>
                            </a>
                        ))}
                    </div>

                    <div className="my-8 h-px bg-white/15" />

                    <div className="flex items-center justify-between">
                        <h2 className="font-heading text-2xl font-normal">Recent Trips</h2>
                        <Link to="/Trips.html" className="flex items-center gap-2 text-sm font-bold text-teal hover:text-white">
                            View All Trips <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                        </Link>
                    </div>

                    {loading ? (
                        <div className="mt-4">
                            <LoadingState message="Loading trips…" />
                        </div>
                    ) : (
                        <div className="mt-4 grid grid-cols-3 gap-5 max-[900px]:grid-cols-1">
                            {previewTrips.length === 0 && (
                                <a
                                    href="/Destination.html"
                                    className="flex h-[214px] items-center justify-center rounded-md border-2 border-dashed border-white/35 bg-panel-dark p-4 text-center text-white/85"
                                >
                                    No trips yet. Create your first trip.
                                </a>
                            )}
                            {previewTrips.map((trip) => (
                                <TripCard key={trip.id} trip={trip} />
                            ))}
                            <a
                                href="/Destination.html"
                                className="flex h-[214px] flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-white/45 bg-panel-dark text-white hover:border-teal"
                            >
                                <i className="fa-solid fa-plus text-2xl" aria-hidden="true" />
                                <span className="font-bold">Create a New Trip</span>
                            </a>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
