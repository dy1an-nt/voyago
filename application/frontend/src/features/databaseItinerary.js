import { fetchDatabaseTrip } from "../api/client.js";

const PERIODS = ["Morning", "Afternoon", "Evening"];

function periodFor(item) {
  const hour = Number(String(item.startDatetime || "").slice(11, 13));
  return hour < 13 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function itineraryCard(item) {
  const kind = item.itemType === "Food Stop" ? "Meal" : item.itemType;
  const rawDescription = String(item.description || "Personalized recommendation");
  const priceMatch = rawDescription.match(/ Estimated cost: (.+?)\.?$/);
  const description = rawDescription.replace(/ Estimated cost:.*$/, "");
  const priceMarkup = item.itemType === "Accommodation"
    ? ""
    : `<b class="schedule-price">${escapeHtml(priceMatch?.[1] || "Price unavailable")}</b>`;
  return `<div class="schedule-item generated-schedule-item">
    <span><span class="schedule-kind">${escapeHtml(kind)}</span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(description)}</small></span>
    ${priceMarkup}
  </div>`;
}

function renderItems(container, itinerary) {
  const days = new Map();
  itinerary.forEach((item) => {
    const day = item.dayNumber || 1;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(item);
  });

  const markup = [...days.entries()].sort(([a], [b]) => a - b).map(([dayNumber, items]) => {
    const periods = PERIODS.map((periodName) => {
      const periodItems = items.filter((item) => periodFor(item) === periodName);
      if (!periodItems.length) return "";
      const cards = periodItems
        .sort((a, b) => (a.itemType === "Food Stop") - (b.itemType === "Food Stop"))
        .map(itineraryCard).join("");
      return `<div class="time-block"><p class="time-label">${periodName}</p><div class="schedule-grid">${cards}</div></div>`;
    }).join("");
    return `<div class="day"><h3 class="day-title">Day ${escapeHtml(dayNumber)}</h3>${periods}</div>`;
  }).join("");
  container.innerHTML = markup;
}

export async function initDatabaseItinerary() {
  const container = document.getElementById("itinerary_list") || document.getElementById("itinerary_days");
  if (!container) return;
  const loading = document.getElementById("itinerary_loading");
  const empty = document.getElementById("itinerary_empty");
  const errorDisplay = document.getElementById("itinerary_error");
  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId");
  if (!tripId) {
    empty?.removeAttribute("hidden");
    empty && (empty.textContent = "No saved itinerary was selected.");
    return;
  }
  loading?.removeAttribute("hidden");
  empty?.setAttribute("hidden", "");
  errorDisplay?.setAttribute("hidden", "");
  try {
    const trip = await fetchDatabaseTrip(tripId);
    document.querySelectorAll("[data-destination]").forEach((node) => { node.textContent = trip.destinations?.[0]?.city || trip.name; });
    const itinerary = Array.isArray(trip.itinerary) ? trip.itinerary : [];
    renderItems(container, itinerary);
    empty?.toggleAttribute("hidden", itinerary.length > 0);
  } catch (error) {
    errorDisplay?.removeAttribute("hidden");
    if (errorDisplay) errorDisplay.textContent = error.message;
  } finally {
    loading?.setAttribute("hidden", "");
  }
}
