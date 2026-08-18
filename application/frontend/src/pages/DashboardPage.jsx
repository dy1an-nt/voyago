import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import { useDashboardData } from "../hooks/useDashboardData.js";
import { useTrips } from "../hooks/useTrips.js";
import { formatDate } from "../lib/trips.js";
import { formatMoney, pieGradient } from "../lib/dashboard.js";
import { formatIssuedAt } from "../lib/notifications.js";

function StatCard({ label, value, sublabel, icon }) {
    return (
        <article className="flex items-center justify-between rounded-md border border-white/20 bg-panel p-5">
            <div>
                <h2 className="text-sm font-bold text-white/85">{label}</h2>
                <p className="mt-1 font-heading text-3xl">{value}</p>
                <p className="text-xs text-white/70">{sublabel}</p>
            </div>
            {icon && (
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-panel-dark text-teal">
                    <i className={`fa-solid ${icon}`} aria-hidden="true" />
                </span>
            )}
        </article>
    );
}

export default function DashboardPage() {
    const { data, loading, error } = useDashboardData();
    const { data: trips } = useTrips();

    const mostRecentTripId = trips?.find((trip) => trip.tripId)?.tripId;
    const expensesHref = mostRecentTripId
        ? `/app/Expenses?tripId=${encodeURIComponent(mostRecentTripId)}`
        : "/app/Trips";

    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar active="dashboard" />

            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <section className="w-full max-w-6xl rounded-lg border border-glass-border bg-glass-bg p-7 shadow-[0_25px_55px_rgba(0,0,0,0.28)]">
                    <p className="mb-4 text-sm font-bold text-white/85">
                        Dashboard <span className="mx-2 text-white/50">&gt;</span>
                    </p>
                    <h1 className="font-heading text-4xl">Dashboard Overview</h1>

                    {loading && (
                        <div className="mt-6">
                            <LoadingState message="Loading your dashboard…" />
                        </div>
                    )}

                    {!loading && error && (
                        <div className="mt-6">
                            <ErrorState message={error} />
                        </div>
                    )}

                    {!loading && !error && data && (
                        <div className="mt-6 flex flex-col gap-6">
                            <div className="grid grid-cols-2 gap-6 max-[900px]:grid-cols-1">
                                {/* left column */}
                                <div className="flex flex-col gap-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <StatCard label="Trips" value={data.totalTrips} sublabel="Total Trips" icon="fa-plane-departure" />
                                        <StatCard
                                            label="In Progress"
                                            value={data.counts["in-progress"]}
                                            sublabel="Active Trips"
                                            icon="fa-person-walking-luggage"
                                        />
                                        <StatCard label="Upcoming" value={data.counts.coming} sublabel="Trips" icon="fa-calendar-days" />
                                        <StatCard
                                            label="Budget Overview"
                                            value={formatMoney(data.totalSpent, data.currencyCode)}
                                            sublabel="Total Spent"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
                                        <article className="rounded-md border border-white/20 bg-panel p-5">
                                            <h2 className="font-heading text-xl font-normal">Trips Progress</h2>
                                            <div className="mt-4 flex items-center gap-5">
                                                <div>
                                                    <p className="font-heading text-3xl">{data.progressPercent}%</p>
                                                    <ul className="mt-3 flex flex-col gap-1.5 text-xs text-white/85">
                                                        <li className="flex items-center gap-2">
                                                            <span className="h-2.5 w-2.5 rounded-full bg-[#ffe25a]" /> Completed Trips
                                                        </li>
                                                        <li className="flex items-center gap-2">
                                                            <span className="h-2.5 w-2.5 rounded-full bg-[#a77df2]" /> Upcoming Trips
                                                        </li>
                                                        <li className="flex items-center gap-2">
                                                            <span className="h-2.5 w-2.5 rounded-full bg-[#ffc05f]" /> In Progress
                                                        </li>
                                                    </ul>
                                                </div>
                                                <div
                                                    className="h-28 w-28 shrink-0 rounded-full bg-panel-dark"
                                                    style={{ background: pieGradient(data.counts, data.totalTrips) ?? undefined }}
                                                />
                                            </div>
                                        </article>

                                        <article className="rounded-md border border-white/20 bg-panel p-5">
                                            <h2 className="font-heading text-xl font-normal">Next Steps</h2>
                                            {data.nextSteps.length === 0 ? (
                                                <p className="mt-3 text-sm text-white/70">
                                                    You're all caught up — nothing needs attention.
                                                </p>
                                            ) : (
                                                <ul className="mt-3 flex flex-col gap-2">
                                                    {data.nextSteps.map((step) => (
                                                        <li key={step} className="flex items-start gap-2 text-sm text-white/85">
                                                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal" /> {step}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                            <Link
                                                to="/app/Notifications"
                                                className="mt-4 flex items-center gap-2 text-sm font-bold text-teal hover:text-white"
                                            >
                                                View All Tasks <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                                            </Link>
                                        </article>
                                    </div>
                                </div>

                                {/* right column: upcoming trips */}
                                <aside className="rounded-md border border-white/20 bg-panel p-5">
                                    <div className="flex items-center justify-between">
                                        <h2 className="font-heading text-xl font-normal">Upcoming Trips</h2>
                                        <Link to="/app/Trips" className="flex items-center gap-2 text-sm font-bold text-teal hover:text-white">
                                            View All <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                                        </Link>
                                    </div>

                                    {data.upcomingTrips.length === 0 ? (
                                        <p className="mt-3 text-sm text-white/70">No upcoming trips. Time to plan one.</p>
                                    ) : (
                                        <div className="mt-3 flex flex-col gap-3">
                                            {data.upcomingTrips.map(({ trip, duration }) => (
                                                <Link
                                                    key={trip.id}
                                                    to={trip.tripId ? `/app/Itinerary?tripId=${encodeURIComponent(trip.tripId)}` : "/app/Trips"}
                                                    className="flex items-center gap-3 rounded-md border border-white/15 bg-panel-dark p-3 hover:border-teal/50"
                                                >
                                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-white/10 text-teal">
                                                        <i className="fa-solid fa-plane" aria-hidden="true" />
                                                    </span>
                                                    <div>
                                                        <h3 className="font-bold">{trip.destination}</h3>
                                                        <p className="text-xs text-white/78">
                                                            {formatDate(trip.startDate)} - {formatDate(trip.endDate)}
                                                        </p>
                                                        <span className="text-xs text-white/60">
                                                            {duration} {duration === 1 ? "day" : "days"}
                                                        </span>
                                                    </div>
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </aside>
                            </div>

                            {/* bottom row */}
                            <div className="grid grid-cols-2 gap-6 max-[900px]:grid-cols-1">
                                <article className="rounded-md border border-white/20 bg-panel p-5">
                                    <h2 className="font-heading text-xl font-normal">Recent Activity</h2>
                                    {data.recentActivity.length === 0 ? (
                                        <p className="mt-3 text-sm text-white/70">No recent activity yet.</p>
                                    ) : (
                                        <div className="mt-3 flex flex-col gap-3">
                                            {data.recentActivity.map((notification) => (
                                                <div key={notification.notificationId} className="flex items-center justify-between text-sm">
                                                    <p className="text-white/90">{notification.title}</p>
                                                    <span className="text-xs text-white/60">{formatIssuedAt(notification.issuedAt)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    <Link
                                        to="/app/Notifications"
                                        className="mt-4 flex items-center gap-2 text-sm font-bold text-teal hover:text-white"
                                    >
                                        View All Activity <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                                    </Link>
                                </article>

                                <article className="rounded-md border border-white/20 bg-panel p-5">
                                    <h2 className="font-heading text-xl font-normal">Quick Actions</h2>
                                    <ul className="mt-3 flex flex-col gap-2">
                                        <li>
                                            <Link to="/app/Destination" className="text-sm font-bold text-teal hover:text-white">
                                                Create New Trip
                                            </Link>
                                        </li>
                                        <li>
                                            <Link to={expensesHref} className="text-sm font-bold text-teal hover:text-white">
                                                Add Expenses
                                            </Link>
                                        </li>
                                        <li>
                                            <Link to="/app/Currency" className="text-sm font-bold text-teal hover:text-white">
                                                Currency Converter
                                            </Link>
                                        </li>
                                    </ul>
                                </article>
                            </div>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}
