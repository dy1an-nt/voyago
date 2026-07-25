import { fetchDatabaseTrip } from "../api/client.js";

function formatDateTime(value) {
  if (!value) return "Time not specified";
  const date = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date);
}

function renderItems(container, itinerary) {
  container.replaceChildren();
  const groups = new Map();
  itinerary.forEach((item) => {
    const day = item.dayNumber || 1;
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(item);
  });

  [...groups.entries()].sort(([a], [b]) => a - b).forEach(([dayNumber, items]) => {
    const day = document.createElement("div");
    day.className = "day";
    const title = document.createElement("h3");
    title.className = "day-title";
    title.textContent = `Day ${dayNumber}`;
    day.append(title);

    items.forEach((item) => {
      const block = document.createElement("div");
      block.className = "time-block";
      const time = document.createElement("p");
      time.className = "time-label";
      time.textContent = `${formatDateTime(item.startDatetime)} – ${formatDateTime(item.endDatetime)}`;
      const grid = document.createElement("div");
      grid.className = "schedule-grid";
      const activity = document.createElement("div");
      activity.className = "schedule-item generated-schedule-item";
      const copy = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = item.name;
      const description = document.createElement("small");
      description.textContent = item.description || "Personalized recommendation";
      copy.append(name, description);
      activity.append(copy);
      grid.append(activity);
      block.append(time, grid);
      day.append(block);
    });
    container.append(day);
  });
}

export async function initDatabaseItinerary() {
  const container = document.getElementById("itinerary_days");
  if (!container) return;
  const params = new URLSearchParams(window.location.search);
  const tripId = params.get("tripId") || sessionStorage.getItem("voyagoTripId");
  if (!tripId) {
    container.textContent = "No saved itinerary was selected. Create a trip to generate personalized recommendations.";
    return;
  }

  container.textContent = "Loading your personalized itinerary...";
  try {
    const trip = await fetchDatabaseTrip(tripId);
    document.querySelectorAll("[data-destination]").forEach((node) => {
      node.textContent = trip.destinations?.[0]?.city || trip.name;
    });
    renderItems(container, Array.isArray(trip.itinerary) ? trip.itinerary : []);
    if (!trip.itinerary?.length) container.textContent = "No itinerary items were returned for this trip.";
  } catch (error) {
    container.textContent = error.message;
  }
}