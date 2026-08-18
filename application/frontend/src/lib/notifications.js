const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// Mirrors the Notification.notification_type ENUM in schema.sql.
export const TYPE_ICONS = {
    "Advisory Change": "fa-triangle-exclamation",
    "Health Reminder": "fa-notes-medical",
    "Trip Status": "fa-umbrella-beach",
    "Activity Warning": "fa-circle-exclamation",
    General: "fa-bell",
};

export function typeIcon(notificationType) {
    return TYPE_ICONS[notificationType] || TYPE_ICONS.General;
}

// The page's two filters split the ENUM in half: lifecycle messages about a
// trip on one side, everything else on the other.
const TRIP_TYPES = ["Trip Status"];

export const NOTIFICATION_TABS = [
    { key: "all", label: "All" },
    { key: "trips", label: "Trips" },
    { key: "updates", label: "Updates" },
];

export function matchesTab(notification, tab) {
    if (tab === "trips") return TRIP_TYPES.includes(notification.notificationType);
    if (tab === "updates") return !TRIP_TYPES.includes(notification.notificationType);
    return true;
}

// MySQL hands back DATETIME as "YYYY-MM-DD HH:MM:SS" with no zone, which Safari
// refuses to parse; normalize to ISO and treat it as UTC like the server stores it.
function parseIssuedAt(value) {
    const text = String(value ?? "");
    const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(text) ? `${text.replace(" ", "T")}Z` : text;
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatIssuedAt(value) {
    const date = parseIssuedAt(value);
    if (!date) return "";

    const elapsed = Date.now() - date.getTime();
    if (elapsed < MINUTE_MS) return "Just now";
    if (elapsed < HOUR_MS) {
        const minutes = Math.floor(elapsed / MINUTE_MS);
        return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
    }
    if (elapsed < DAY_MS) {
        const hours = Math.floor(elapsed / HOUR_MS);
        return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    }
    if (elapsed < 7 * DAY_MS) {
        const days = Math.floor(elapsed / DAY_MS);
        return `${days} day${days === 1 ? "" : "s"} ago`;
    }
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}
