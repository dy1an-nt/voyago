import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/client.js";

// Maps the Notification.notification_type ENUM onto the page's tab filters.
const TRIP_TYPES = ["Trip Status"];

const TYPE_ICONS = {
  "Advisory Change": "fa-triangle-exclamation",
  "Health Reminder": "fa-notes-medical",
  "Trip Status": "fa-umbrella-beach",
  "Activity Warning": "fa-circle-exclamation",
  General: "fa-bell",
};

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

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

function matchesTab(notification, tab) {
  if (tab === "trips") return TRIP_TYPES.includes(notification.notificationType);
  if (tab === "updates") return !TRIP_TYPES.includes(notification.notificationType);
  return true;
}

function createNotificationCard(notification, onRead) {
  const card = document.createElement("article");
  card.className = "notification-item";
  card.dataset.notificationId = String(notification.notificationId);
  card.dataset.read = String(notification.isRead);

  const avatar = document.createElement("div");
  avatar.className = "sender-avatar";
  const avatarIcon = document.createElement("i");
  avatarIcon.className = `fa-solid ${TYPE_ICONS[notification.notificationType] || TYPE_ICONS.General}`;
  avatar.append(avatarIcon);

  const information = document.createElement("div");
  information.className = "notification-information";

  const heading = document.createElement("div");
  heading.className = "notification-heading";

  const headingText = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = notification.title;
  const subtitle = document.createElement("p");
  subtitle.textContent = notification.tripName || notification.notificationType;
  headingText.append(title, subtitle);

  const time = document.createElement("span");
  time.className = "notification-time";
  time.textContent = formatIssuedAt(notification.issuedAt);
  heading.append(headingText, time);

  const message = document.createElement("p");
  message.className = "shared-message";
  message.textContent = notification.message;

  information.append(heading, message);

  const actions = document.createElement("div");
  actions.className = "notification-actions";

  if (notification.tripId) {
    const tripLink = document.createElement("a");
    tripLink.className = "view-trip-button";
    tripLink.href = `./Itinerary.html?tripId=${encodeURIComponent(notification.tripId)}`;
    tripLink.textContent = "View Trip ";
    const arrow = document.createElement("i");
    arrow.className = "fa-solid fa-arrow-right";
    tripLink.append(arrow);
    actions.append(tripLink);
  }

  if (!notification.isRead) {
    const readButton = document.createElement("button");
    readButton.type = "button";
    readButton.className = "mark-read-button";
    readButton.textContent = "Mark as read";
    readButton.addEventListener("click", async () => {
      readButton.disabled = true;
      try {
        await markNotificationRead(notification.notificationId);
        notification.isRead = true;
        card.dataset.read = "true";
        readButton.remove();
        onRead();
      } catch (error) {
        readButton.disabled = false;
      }
    });
    actions.append(readButton);
  }

  if (actions.children.length > 0) information.append(actions);

  card.append(avatar, information);
  return card;
}

export function initNotifications() {
  const list = document.querySelector("[data-notification-list]");
  if (!list) return;

  const loading = document.getElementById("notifications_loading");
  const empty = document.getElementById("notifications_empty");
  const errorState = document.getElementById("notifications_error");
  const tabs = [...document.querySelectorAll("[data-notification-tab]")];
  const readAllButton = document.querySelector("[data-mark-all-read]");
  const unreadBadge = document.querySelector("[data-unread-count]");

  let notifications = [];
  let activeTab = tabs.find((tab) => tab.classList.contains("active"))?.dataset.notificationTab || "all";

  function refreshUnreadCount() {
    const unread = notifications.filter((notification) => !notification.isRead).length;
    if (unreadBadge) {
      unreadBadge.textContent = String(unread);
      unreadBadge.toggleAttribute("hidden", unread === 0);
    }
    if (readAllButton) {
      readAllButton.toggleAttribute("hidden", unread === 0);
      readAllButton.disabled = false;
    }
  }

  function render() {
    const visible = notifications.filter((notification) => matchesTab(notification, activeTab));
    list.replaceChildren(
      ...visible.map((notification) => createNotificationCard(notification, refreshUnreadCount))
    );
    empty?.toggleAttribute("hidden", visible.length > 0);
    refreshUnreadCount();
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeTab = tab.dataset.notificationTab;
      tabs.forEach((other) => other.classList.toggle("active", other === tab));
      render();
    });
  });

  readAllButton?.addEventListener("click", async () => {
    readAllButton.disabled = true;
    try {
      await markAllNotificationsRead();
      notifications.forEach((notification) => {
        notification.isRead = true;
      });
      render();
    } catch (error) {
      readAllButton.disabled = false;
    }
  });

  async function load() {
    loading?.removeAttribute("hidden");
    empty?.setAttribute("hidden", "");
    errorState?.setAttribute("hidden", "");
    try {
      const data = await fetchNotifications();
      notifications = Array.isArray(data?.results) ? data.results : [];
      render();
    } catch (error) {
      notifications = [];
      list.replaceChildren();
      if (errorState) {
        errorState.textContent = error.message;
        errorState.removeAttribute("hidden");
      }
      refreshUnreadCount();
    } finally {
      loading?.setAttribute("hidden", "");
    }
  }

  load();
}
