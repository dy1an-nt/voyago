import { deleteDatabaseTrip, fetchDatabaseTrips } from "../api/client.js";

const TRIPS_STORAGE_KEY = "voyagoTrips";
const DAY_MS = 24 * 60 * 60 * 1000;

function readTrips() {
  try {
    const trips = JSON.parse(localStorage.getItem(TRIPS_STORAGE_KEY));
    return Array.isArray(trips) ? trips : [];
  } catch (error) {
    return [];
  }
}

function writeTrips(trips) {
  localStorage.setItem(TRIPS_STORAGE_KEY, JSON.stringify(trips));
}

export function saveWizardTrip({ destination, startDate, endDate, tripId = null }) {
  const name = String(destination || "").trim();
  if (!name || !startDate || !endDate) return null;
  const trip = {
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
    destination: name,
    startDate,
    endDate,
    createdAt: new Date().toISOString(),
    tripId,
  };
  writeTrips([trip, ...readTrips()]);
  return trip;
}

function parseLocalDate(dateString) {
  const [year, month, day] = String(dateString).split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatDate(dateString) {
  const date = parseLocalDate(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function tripParams(trip) {
  const params = new URLSearchParams({
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
  });
  if (trip.tripId) params.set("tripId", trip.tripId);
  return params;
}

function normalizeDatabaseTrip(trip) {
  const name = String(trip.name || "").trim();
  return {
    id: `database-${trip.tripId}`,
    tripId: trip.tripId,
    destination: name.replace(/\s+Trip$/i, "") || "Trip",
    startDate: String(trip.startDate || "").slice(0, 10),
    endDate: String(trip.endDate || "").slice(0, 10),
    createdAt: trip.createdAt,
  };
}

export async function loadTrips() {
  if (localStorage.getItem("token")) {
    try {
      const databaseTrips = await fetchDatabaseTrips();
      if (Array.isArray(databaseTrips)) return databaseTrips.map(normalizeDatabaseTrip);
    } catch (error) {
      // Fall back to browser-saved trips if the authenticated API is unavailable.
    }
  }
  return readTrips();
}

function createTripCard(trip) {
  const card = document.createElement("a");
  card.href = `./Itinerary.html?${tripParams(trip)}`;
  card.className = "trip-card saved-trip-card";
  const label = document.createElement("div");
  label.className = "trip-label";
  const destination = document.createElement("h3");
  destination.textContent = trip.destination;
  const dates = document.createElement("p");
  dates.textContent = `${formatDate(trip.startDate)} - ${formatDate(trip.endDate)}`;
  label.append(destination, dates);
  card.append(label);
  return card;
}

export function tripDuration(trip) {
  const start = parseLocalDate(trip.startDate);
  const end = parseLocalDate(trip.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(1, Math.round((end - start) / DAY_MS) + 1);
}

export function tripStatus(trip) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = parseLocalDate(trip.startDate);
  const end = parseLocalDate(trip.endDate);
  if (today < start) return { key: "coming", label: "Coming" };
  if (today > end) return { key: "finished", label: "Finished" };
  return { key: "in-progress", label: "In Progress" };
}

function createManageTripCard(trip, template, onDeleted) {
  const fragment = template.content.cloneNode(true);
  const card = fragment.querySelector(".manage-trip-card");
  const duration = tripDuration(trip);
  const status = tripStatus(trip);
  card.dataset.tripId = trip.id;
  card.querySelector("[data-trip-title]").textContent =
    `${duration} ${duration === 1 ? "day" : "days"} trip in ${trip.destination}`;
  const start = card.querySelector("[data-trip-start]");
  start.dateTime = trip.startDate;
  start.textContent = formatDate(trip.startDate);
  const end = card.querySelector("[data-trip-end]");
  end.dateTime = trip.endDate;
  end.textContent = formatDate(trip.endDate);
  const statusElement = card.querySelector("[data-trip-status]");
  statusElement.dataset.status = status.key;
  statusElement.textContent = status.label;
  card.querySelector("[data-itinerary-link]").href = `./Itinerary.html?${tripParams(trip)}`;
  card.querySelector("[data-trip-delete]").addEventListener("click", async () => {
    const button = card.querySelector("[data-trip-delete]");
    button.disabled = true;
    try {
      if (trip.tripId) await deleteDatabaseTrip(trip.tripId);
      if (trip.tripId) {
        localStorage.removeItem(`voyagoTripContext:${trip.tripId}`);
        localStorage.removeItem(`voyagoAccommodation:${trip.tripId}`);
        localStorage.removeItem(`voyagoFlightRecommendation:${trip.tripId}`);
        localStorage.removeItem(`voyagoFlightRecommendation:v2:${trip.tripId}`);
        localStorage.removeItem(`voyagoFlightRecommendation:v3:${trip.tripId}`);
        localStorage.removeItem(`voyagoFlightRecommendation:v4:${trip.tripId}`);
        localStorage.removeItem(`voyagoFlightRecommendation:v5:${trip.tripId}`);
        sessionStorage.removeItem(`voyagoAccommodationRecommendations:${trip.tripId}`);
      }
      writeTrips(readTrips().filter((savedTrip) => savedTrip.id !== trip.id && savedTrip.tripId !== trip.tripId));
      card.remove();
      onDeleted();
    } catch (error) {
      button.disabled = false;
    }
  });
  return fragment;
}

async function renderTripList(list) {
  const loading = document.getElementById("trips_loading");
  const empty = document.getElementById("trips_empty");
  const createButton = list.querySelector("[data-create-trip]");
  loading?.removeAttribute("hidden");
  empty?.setAttribute("hidden", "");
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const limit = Number.parseInt(list.dataset.tripLimit, 10);
  const trips = await loadTrips();
  const visibleTrips = Number.isInteger(limit) ? trips.slice(0, limit) : trips;
  let renderedCount = 0;
  visibleTrips.forEach((trip) => {
    if (!trip.destination || !trip.startDate || !trip.endDate) return;
    list.insertBefore(createTripCard(trip), createButton);
    renderedCount += 1;
  });
  loading?.setAttribute("hidden", "");
  empty?.toggleAttribute("hidden", renderedCount > 0);
}

async function renderManageTrips() {
  const list = document.getElementById("manage_trip_list");
  const empty = document.getElementById("manage_trips_empty");
  const template = document.getElementById("trip_card_template");
  if (!list || !empty || !(template instanceof HTMLTemplateElement)) return;
  const trips = await loadTrips();
  list.replaceChildren();

  let renderedCount = 0;
  trips.forEach((trip) => {
    try {
      list.append(createManageTripCard(trip, template, () => {
        empty.toggleAttribute("hidden", Boolean(list.children.length));
      }));
      renderedCount += 1;
    } catch (error) {
      // Ignore stale or malformed browser data and preserve the empty fallback.
    }
  });

  empty.toggleAttribute("hidden", renderedCount > 0);
}

// EnterExpenses needs a tripId and otherwise dead-ends on "No trip selected",
// so point Home's expenses shortcut at the most recent trip. The markup ships
// with href="./Trips.html", which stays put when the traveler has no trips or
// the lookup fails - the same pattern dashboard.js uses for its trip links.
async function linkExpensesShortcut() {
  const shortcuts = [...document.querySelectorAll("[data-expenses-link]")];
  if (!shortcuts.length) return;
  const mostRecent = (await loadTrips()).find((trip) => trip.tripId);
  if (!mostRecent) return;
  shortcuts.forEach((shortcut) => {
    shortcut.href = `./EnterExpenses.html?tripId=${encodeURIComponent(mostRecent.tripId)}`;
  });
}

export function initTripLists() {
  document.querySelectorAll("[data-trip-list]").forEach((list) => {
    renderTripList(list).catch(() => {
      document.getElementById("trips_loading")?.setAttribute("hidden", "");
      document.getElementById("trips_empty")?.removeAttribute("hidden");
    });
  });
  renderManageTrips().catch(() => {
    document.getElementById("manage_trips_empty")?.removeAttribute("hidden");
  });
  linkExpensesShortcut().catch(() => {
    // Leave the Trips.html fallback in place.
  });
}
