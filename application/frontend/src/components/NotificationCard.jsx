import { Link } from "react-router-dom";
import { formatIssuedAt, typeIcon } from "../lib/notifications.js";

export default function NotificationCard({ notification, onMarkRead, marking, error }) {
    const unread = !notification.isRead;

    return (
        <article
            className={`flex gap-4 rounded-md border p-4 ${unread ? "border-teal/40 bg-panel" : "border-white/15 bg-panel-dark opacity-80"}`}
        >
            <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${unread ? "bg-teal/15 text-teal" : "bg-white/10 text-white/60"}`}
            >
                <i className={`fa-solid ${typeIcon(notification.notificationType)}`} aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h3 className="break-words font-heading text-lg font-normal">
                            {notification.title}
                            {unread && <span className="ml-2 align-middle text-xs font-bold text-teal">NEW</span>}
                        </h3>
                        <p className="text-xs text-white/60">{notification.tripName || notification.notificationType}</p>
                    </div>
                    <span className="shrink-0 text-xs text-white/60">{formatIssuedAt(notification.issuedAt)}</span>
                </div>

                <p className="mt-2 break-words text-sm text-white/85">{notification.message}</p>

                <div className="mt-3 flex flex-wrap items-center gap-4">
                    {notification.tripId && (
                        <Link
                            to={`/app/Itinerary?tripId=${encodeURIComponent(notification.tripId)}`}
                            className="text-sm font-bold text-teal hover:text-white"
                        >
                            View Trip <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                        </Link>
                    )}
                    {unread && (
                        <button
                            type="button"
                            onClick={() => onMarkRead(notification)}
                            disabled={marking}
                            className="text-sm font-bold text-white/70 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {marking ? "Marking…" : "Mark as read"}
                        </button>
                    )}
                </div>

                {error && <p className="mt-2 text-sm text-danger-text" role="alert">{error}</p>}
            </div>
        </article>
    );
}
