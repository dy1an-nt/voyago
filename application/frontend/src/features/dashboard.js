import { fetchDatabaseTrip, fetchNotifications, fetchTripBudget } from "../api/client.js";
import { formatDate, loadTrips, tripDuration, tripStatus } from "./tripList.js";
import { formatIssuedAt } from "./notifications.js";

const STATUS_COLORS = {
  finished: "#ffe25a",
  "in-progress": "#ffc05f",
  coming: "#a77df2",
};

function formatMoney(amount, currencyCode) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "$0.00";
  return value.toLocaleString("en-US", { style: "currency", currency: currencyCode || "USD", maximumFractionDigits: 2 });
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function renderPie(counts, total) {
  const pie = document.getElementById("trips_pie");
  if (!pie) return;
  if (total === 0) {
    pie.style.background = "var(--card-bg-light)";
    return;
  }
  let angle = 0;
  const stops = ["finished", "in-progress", "coming"].map((key) => {
    const start = angle;
    angle += (counts[key] / total) * 360;
    return `${STATUS_COLORS[key]} ${start}deg ${angle}deg`;
  });
  pie.style.background = `conic-gradient(${stops.join(", ")})`;
}

function renderUpcomingTrips(trips) {
  const list = document.getElementById("upcoming_trips_list");
  const empty = document.getElementById("upcoming_trips_empty");
  const template = document.getElementById("upcoming_trip_template");
  if (!list || !(template instanceof HTMLTemplateElement)) return;

  const upcoming = trips
    .filter((trip) => tripStatus(trip).key === "coming")
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 2);

  list.replaceChildren();
  upcoming.forEach((trip) => {
    const fragment = template.content.cloneNode(true);
    fragment.querySelector("[data-trip-title]").textContent = trip.destination;
    fragment.querySelector("[data-trip-dates]").textContent = `${formatDate(trip.startDate)} - ${formatDate(trip.endDate)}`;
    const duration = tripDuration(trip);
    fragment.querySelector("[data-trip-duration]").textContent = `${duration} ${duration === 1 ? "day" : "days"}`;
    fragment.querySelector("[data-trip-link]").href = trip.tripId ? `./Itinerary.html?tripId=${encodeURIComponent(trip.tripId)}` : "./Trips.html";
    list.append(fragment);
  });
  empty?.toggleAttribute("hidden", upcoming.length > 0);
}

async function renderRecentActivity() {
  const list = document.getElementById("recent_activity_list");
  const empty = document.getElementById("recent_activity_empty");
  const template = document.getElementById("activity_row_template");
  if (!list || !(template instanceof HTMLTemplateElement)) return;

  let notifications = [];
  try {
    const data = await fetchNotifications();
    notifications = Array.isArray(data?.results) ? data.results : [];
  } catch (error) {
    // Recent Activity is a nice-to-have, not a requirement of the dashboard.
  }

  list.replaceChildren();
  notifications.slice(0, 3).forEach((notification) => {
    const fragment = template.content.cloneNode(true);
    fragment.querySelector("[data-activity-text]").textContent = notification.title;
    fragment.querySelector("[data-activity-time]").textContent = formatIssuedAt(notification.issuedAt);
    list.append(fragment);
  });
  empty?.toggleAttribute("hidden", notifications.length > 0);
}

function renderNextSteps(steps) {
  const list = document.getElementById("next_steps_list");
  const empty = document.getElementById("next_steps_empty");
  const template = document.getElementById("next_step_template");
  if (!list || !(template instanceof HTMLTemplateElement)) return;

  list.replaceChildren();
  steps.slice(0, 5).forEach((text) => {
    const fragment = template.content.cloneNode(true);
    fragment.querySelector("[data-step-text]").textContent = text;
    list.append(fragment);
  });
  empty?.toggleAttribute("hidden", steps.length > 0);
}

// Only trips actually saved to the database (a real tripId) have budget and
// itinerary detail to fetch - trips still sitting in localStorage as an
// unsynced wizard draft are counted in the stats above but skipped here.
async function loadTripDetails(trips) {
  const withTripId = trips.filter((trip) => trip.tripId);
  const results = await Promise.all(
    withTripId.map(async (trip) => {
      const [detail, budget] = await Promise.all([
        fetchDatabaseTrip(trip.tripId).catch(() => null),
        fetchTripBudget(trip.tripId).catch(() => null),
      ]);
      return { trip, detail, budget };
    })
  );
  return results;
}

export async function initDashboard() {
  const loading = document.getElementById("dashboard_loading");
  const errorDisplay = document.getElementById("dashboard_error");
  const content = document.getElementById("dashboard_content");
  if (!loading || !errorDisplay || !content) return;

  if (!localStorage.getItem("token")) {
    errorDisplay.textContent = "Log in to see your personalized dashboard.";
    errorDisplay.hidden = false;
    return;
  }

  loading.hidden = false;
  try {
    const trips = await loadTrips();
    const statuses = trips.map((trip) => tripStatus(trip));
    const counts = {
      finished: statuses.filter((status) => status.key === "finished").length,
      "in-progress": statuses.filter((status) => status.key === "in-progress").length,
      coming: statuses.filter((status) => status.key === "coming").length,
    };

    setText("stat_total_trips", String(trips.length));
    setText("stat_in_progress", String(counts["in-progress"]));
    setText("stat_upcoming", String(counts.coming));
    setText(
      "progress_percent",
      trips.length ? `${Math.round((counts.finished / trips.length) * 100)}%` : "0%"
    );
    renderPie(counts, trips.length);
    renderUpcomingTrips(trips);

    const details = await loadTripDetails(trips);
    const currencyCode = details.find((entry) => entry.budget)?.budget?.currencyCode;
    const totalSpent = details.reduce((sum, entry) => sum + (Number(entry.budget?.spent) || 0), 0);
    setText("stat_total_spent", formatMoney(totalSpent, currencyCode));

    const steps = [];
    details.forEach(({ trip, detail, budget }) => {
      if (detail && (!detail.itinerary || detail.itinerary.length === 0)) {
        steps.push(`Add itinerary items to ${trip.destination}`);
      }
      if (!budget) {
        steps.push(`Set a budget for ${trip.destination}`);
      }
    });
    renderNextSteps(steps);

    await renderRecentActivity();

    content.hidden = false;
  } catch (error) {
    errorDisplay.textContent = error.message;
    errorDisplay.hidden = false;
  } finally {
    loading.hidden = true;
  }
}
