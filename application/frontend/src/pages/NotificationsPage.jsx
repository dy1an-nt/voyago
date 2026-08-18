import { useState } from "react";
import { Link } from "react-router-dom";
import AppNavbar from "../components/AppNavbar.jsx";
import NotificationCard from "../components/NotificationCard.jsx";
import WidgetBoundary from "../components/WidgetBoundary.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { useNotifications } from "../hooks/useNotifications.js";
import { NOTIFICATION_TABS, matchesTab } from "../lib/notifications.js";

const EMPTY_COPY = {
    all: "No notifications yet.",
    trips: "No trip updates yet.",
    updates: "No advisories or reminders yet.",
};

function Shell({ children }) {
    return (
        <div className="min-h-screen bg-[#0b1728] text-white">
            <AppNavbar />
            <main className="flex justify-center px-10 py-8 max-[900px]:px-4">
                <div className="w-full max-w-3xl">{children}</div>
            </main>
        </div>
    );
}

export default function NotificationsPage() {
    const { notifications, unreadCount, loading, error, sessionExpired, markRead, markAllRead } = useNotifications();
    const [activeTab, setActiveTab] = useState("all");
    const [markingId, setMarkingId] = useState(null);
    const [cardError, setCardError] = useState({ id: null, message: "" });
    const [allError, setAllError] = useState("");
    const [markingAll, setMarkingAll] = useState(false);

    async function handleMarkRead(notification) {
        setMarkingId(notification.notificationId);
        setCardError({ id: null, message: "" });
        try {
            await markRead(notification.notificationId);
        } catch (markError) {
            setCardError({
                id: notification.notificationId,
                message: markError.message || "This notification could not be marked as read.",
            });
        } finally {
            setMarkingId(null);
        }
    }

    async function handleMarkAllRead() {
        setMarkingAll(true);
        setAllError("");
        try {
            await markAllRead();
        } catch (markError) {
            setAllError(markError.message || "Your notifications could not be marked as read.");
        } finally {
            setMarkingAll(false);
        }
    }

    if (loading) {
        return (
            <Shell>
                <LoadingState message="Loading your notifications…" />
            </Shell>
        );
    }

    if (sessionExpired) {
        return (
            <Shell>
                <ErrorState message={error || "Your login has expired. Please log in again."} />
                <Link
                    to={`/app/LogIn?returnTo=${encodeURIComponent("/app/Notifications")}`}
                    className="mt-4 inline-block rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold"
                >
                    Log in to continue
                </Link>
            </Shell>
        );
    }

    if (error) {
        return (
            <Shell>
                <ErrorState message={error} />
                <Link to="/app/Home" className="mt-4 inline-block text-sm font-bold text-teal hover:text-white">
                    Back to home
                </Link>
            </Shell>
        );
    }

    const visible = notifications.filter((notification) => matchesTab(notification, activeTab));

    return (
        <Shell>
            <header className="flex items-end justify-between gap-4 max-[900px]:flex-col max-[900px]:items-start">
                <div>
                    <h1 className="font-heading text-3xl">
                        Notifications
                        {unreadCount > 0 && (
                            <span className="ml-3 rounded-full bg-teal px-3 py-1 align-middle text-sm font-bold text-[#0b1728]">
                                {unreadCount}
                            </span>
                        )}
                    </h1>
                    <p className="mt-1 text-white/78">Trip updates, advisories, and reminders.</p>
                </div>
                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={markingAll}
                        className="rounded-xl border border-white/45 bg-primary px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {markingAll ? "Marking…" : "Mark all as read"}
                    </button>
                )}
            </header>

            {allError && (
                <div className="mt-4">
                    <ErrorState message={allError} />
                </div>
            )}

            <div role="tablist" aria-label="Filter notifications" className="mt-6 flex gap-2">
                {NOTIFICATION_TABS.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`rounded-xl px-4 py-2 text-sm font-bold ${
                            activeTab === tab.key ? "bg-teal text-[#0b1728]" : "border border-white/25 text-white hover:border-teal"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="mt-4">
                {visible.length === 0 ? (
                    <EmptyState message={EMPTY_COPY[activeTab]} />
                ) : (
                    <WidgetBoundary label="Your notifications">
                        <div className="flex flex-col gap-3">
                            {visible.map((notification) => (
                                <NotificationCard
                                    key={notification.notificationId}
                                    notification={notification}
                                    onMarkRead={handleMarkRead}
                                    marking={markingId === notification.notificationId}
                                    error={cardError.id === notification.notificationId ? cardError.message : ""}
                                />
                            ))}
                        </div>
                    </WidgetBoundary>
                )}
            </div>
        </Shell>
    );
}
