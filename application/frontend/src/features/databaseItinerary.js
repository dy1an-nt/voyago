import {
  fetchDatabaseTrip,
  requestReplacementCandidates,
  updateItineraryItem,
} from "../api/client.js";
import { loadLocalRate, renderRateNote, withLocal } from "../utils/localCurrency.js";

const PERIODS = ["Morning", "Afternoon", "Evening"];

function moneyWithLocal(usd) {
  return withLocal(money(usd), usd);
}

function periodFor(item) {
  const hour = Number(String(item.startDatetime || "").slice(11, 13));
  return hour < 13 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}

function itemType(item) {
  return item.itemType === "Food Stop" ? "meal" : item.itemType === "Activity" ? "activity" : "accommodation";
}

function itemCost(item) {
  const match = String(item.description || "").match(/ Estimated cost:\s*[^\d]*([\d,.]+)/i);
  return match ? Number.parseFloat(match[1].replace(/,/g, "")) || 0 : 0;
}

function money(value) {
  return Number(value).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function databaseDatetime(value) {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/);
  return match ? `${match[1]} ${match[2]}:${match[3] || "00"}` : value;
}

function dateOnly(value) {
  return String(value || "").match(/^\d{4}-\d{2}-\d{2}/)?.[0] || null;
}

// The traveler's dates are also kept in voyagoTripContext / sessionStorage by
// the trip wizard. Falling back to them matters because tripDays(null) returns
// 1, which quietly priced an 8-day trip's transportation as a single-day $25
// transfer whenever the trip record could not be fetched.
function storedTripDates() {
  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId");
  let context = {};
  try {
    context = JSON.parse(localStorage.getItem(`voyagoTripContext:${tripId}`) || "{}") || {};
  } catch {
    context = {};
  }
  return {
    startDate: context.startDate || sessionStorage.getItem("voyagoStartDate") || null,
    endDate: context.endDate || sessionStorage.getItem("voyagoEndDate") || null,
  };
}

// null means "trip length unknown", which is different from a one-day trip.
// Returning 1 here billed $25 of airport transfers against a trip that could
// not be loaded at all.
function tripDays(trip) {
  const dates = trip?.startDate && trip?.endDate ? trip : storedTripDates();
  const start = new Date(`${dateOnly(dates?.startDate)}T00:00:00Z`);
  const end = new Date(`${dateOnly(dates?.endDate)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;
  return Math.floor((end - start) / 86400000) + 1;
}

function travelerCount() {
  return Math.max(1, Number(sessionStorage.getItem("voyagoTravelers")) || 1);
}

export function estimateTransportation(trip, travelers = travelerCount()) {
  const days = tripDays(trip);
  if (!days) return 0;
  const airportTransfersPerTraveler = days > 1 ? 50 : 25;
  const localTransitDays = Math.max(0, days - 2);
  return travelers * (airportTransfersPerTraveler + localTransitDays * 12);
}

function recalculateBudget(itinerary, trip) {
  const travelers = travelerCount();
  const activityCost = travelers * itinerary.filter((item) => itemType(item) === "activity").reduce((sum, item) => sum + itemCost(item), 0);
  const foodCost = travelers * itinerary.filter((item) => itemType(item) === "meal").reduce((sum, item) => sum + itemCost(item), 0);
  const transportationCost = estimateTransportation(trip, travelers);
  const activityCell = document.getElementById("budget_activities");
  const foodCell = document.getElementById("budget_food");
  if (activityCell) { activityCell.dataset.amount = String(activityCost); activityCell.innerHTML = moneyWithLocal(activityCost); }
  if (foodCell) { foodCell.dataset.amount = String(foodCost); foodCell.innerHTML = moneyWithLocal(foodCost); }
  const transportationCell = document.getElementById("budget_transportation");
  if (transportationCell) {
    transportationCell.dataset.amount = String(transportationCost);
    transportationCell.innerHTML = moneyWithLocal(transportationCost);
    transportationCell.title = `${travelers} traveler${travelers === 1 ? "" : "s"}: estimated airport transfers plus $12 local transit per full destination day`;
  }
  const ids = ["budget_flight", "budget_accommodation", "budget_activities", "budget_food", "budget_transportation"];
  const total = ids.reduce((sum, id) => sum + Number(document.getElementById(id)?.dataset.amount || 0), 0);
  // No invented ceiling. This defaulted to 5000, so a page with no budget set
  // reported a confident "Remaining" against a limit the traveler never chose.
  const storedCeiling = sessionStorage.getItem("voyagoBudget");
  const ceiling = storedCeiling ? Number(storedCeiling) : null;
  const totalCell = document.getElementById("estimated_total");
  const remaining = document.getElementById("remaining_budget");
  if (totalCell) totalCell.innerHTML = moneyWithLocal(total);
  if (remaining) {
    if (!Number.isFinite(ceiling)) {
      remaining.textContent = "Not set";
      remaining.closest("tr")?.classList.remove("over-budget");
    } else {
      const balance = ceiling - total;
      remaining.innerHTML = `${balance < 0 ? "−" : ""}${moneyWithLocal(Math.abs(balance))}`;
      remaining.closest("tr")?.classList.toggle("over-budget", balance < 0);
    }
  }
  renderRateNote();
}

function cardMarkup(item) {
  const kind = item.itemType === "Food Stop" ? "Meal" : item.itemType;
  const rawDescription = String(item.description || "Personalized recommendation");
  const description = rawDescription.replace(/ Estimated cost:.*$/, "");
  const removable = itemType(item) !== "accommodation";
  return `<div class="schedule-item generated-schedule-item" data-item-id="${item.itineraryItemId}">
    ${removable ? `<button class="schedule-remove" type="button" aria-label="Remove ${escapeHtml(item.name)}">&times;</button>` : ""}
    <span><span class="schedule-kind">${escapeHtml(kind)}</span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(description)}</small></span>
    ${removable ? `<b class="schedule-price">${itemCost(item) ? `${moneyWithLocal(itemCost(item) * travelerCount())}<small>${travelerCount() > 1 ? `total for ${travelerCount()} travelers` : "per traveler"}</small>` : "Free"}</b>` : ""}
  </div>`;
}

function emptyMarkup(item) {
  const label = itemType(item) === "meal" ? "meal" : "activity";
  return `<div class="schedule-item schedule-empty" data-empty-for="${item.itineraryItemId}">
    <span><strong>${label[0].toUpperCase() + label.slice(1)} removed</strong><small>Choose what you would like to do with this open time.</small></span>
    <div class="schedule-empty-actions"><button type="button" data-action="undo">Undo</button><button type="button" data-action="replace">Replace with something else</button></div>
  </div>`;
}

function renderItems(container, itinerary) {
  const days = new Map();
  itinerary.forEach((item) => {
    const day = item.dayNumber || 1;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(item);
  });
  container.innerHTML = [...days.entries()].sort(([a], [b]) => a - b).map(([dayNumber, items]) => {
    const periods = PERIODS.map((periodName) => {
      const periodItems = items.filter((item) => periodFor(item) === periodName);
      if (!periodItems.length) return "";
      const cards = periodItems.sort((a, b) => (a.itemType === "Food Stop") - (b.itemType === "Food Stop")).map(cardMarkup).join("");
      return `<div class="time-block"><p class="time-label">${periodName}</p><div class="schedule-grid">${cards}</div></div>`;
    }).join("");
    return `<div class="day"><h3 class="day-title">Day ${escapeHtml(dayNumber)}</h3>${periods}</div>`;
  }).join("");
}

function createPayload(item, replacement = null) {
  const cost = Number(replacement?.estimatedCost);
  return {
    name: replacement?.title || item.name,
    itemType: item.itemType,
    description: replacement ? `${replacement.description} Estimated cost: ${money(Number.isFinite(cost) ? cost : 0)}.` : item.description,
    startDatetime: databaseDatetime(item.startDatetime),
    endDatetime: databaseDatetime(item.endDatetime),
    dayNumber: item.dayNumber,
    locationName: item.locationName,
    destinationId: item.destinationId,
  };
}

export async function initDatabaseItinerary() {
  const container = document.getElementById("itinerary_list") || document.getElementById("itinerary_days");
  if (!container) return;
  const loading = document.getElementById("itinerary_loading");
  const empty = document.getElementById("itinerary_empty");
  const errorDisplay = document.getElementById("itinerary_error");
  const modal = document.getElementById("replacement_modal");
  const candidatesNode = document.getElementById("replacement_candidates");
  const modalStatus = document.getElementById("replacement_modal_status");
  const confirmReplacement = document.getElementById("confirm_replacement");
  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId");
  let itinerary = [];
  let tripDetails = null;
  let removed = null;
  let selectedCandidate = null;
  const refreshBudget = () => recalculateBudget(itinerary, tripDetails);
  document.addEventListener("voyago:budget-recalculate", refreshBudget);
  // Total the table even with no trip to load. Returning before this left the
  // budget rows entirely unowned, so the markup's placeholder figures stayed on
  // screen - the navbar's Itinerary link showed $750 activities, $900 food and
  // $350 transportation for a trip that does not exist.
  if (!tripId) { empty?.removeAttribute("hidden"); refreshBudget(); return; }
  loading?.removeAttribute("hidden");
  try {
    const trip = await fetchDatabaseTrip(tripId);
    tripDetails = trip;
    document.querySelectorAll("[data-destination]").forEach((node) => { node.textContent = trip.destinations?.[0]?.city || trip.name; });
    itinerary = Array.isArray(trip.itinerary) ? trip.itinerary : [];
    // Resolve the rate before the first render so prices aren't drawn in USD
    // and then rewritten a moment later.
    await loadLocalRate(trip);
    renderItems(container, itinerary);
    refreshBudget();
    empty?.toggleAttribute("hidden", itinerary.length > 0);
  } catch (error) {
    errorDisplay?.removeAttribute("hidden");
    if (errorDisplay) errorDisplay.textContent = error.message;
    // Still total the rows we do know about. Skipping this left the placeholder
    // figures on screen whenever the trip request failed.
    refreshBudget();
  } finally { loading?.setAttribute("hidden", ""); }

  async function restoreOriginal() {
    if (!removed) return;
    itinerary.push(removed.item);
    renderItems(container, itinerary);
    refreshBudget();
    removed = null;
  }

  async function chooseReplacement(candidate) {
    if (!removed) return;
    const saved = await updateItineraryItem(tripId, removed.item.itineraryItemId, createPayload(removed.item, candidate));
    itinerary.push(saved);
    renderItems(container, itinerary);
    refreshBudget();
    removed = null;
    modal.close();
  }

  async function openReplacements() {
    modal.showModal();
    selectedCandidate = null;
    confirmReplacement.disabled = true;
    candidatesNode.replaceChildren();
    modalStatus.textContent = "Finding replacement choices…";
    try {
      const item = removed.item;
      const result = await requestReplacementCandidates(tripId, {
        dayNumber: item.dayNumber,
        period: periodFor(item),
        type: itemType(item),
        exclude: itinerary.map((entry) => entry.name).concat(item.name),
      });
      const candidates = Array.isArray(result.candidates) ? result.candidates : [];
      modalStatus.textContent = candidates.length ? "Select one option, then customize your itinerary." : "No alternatives are available right now.";
      candidates.forEach((candidate) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "replacement-candidate";
        button.innerHTML = `<strong>${escapeHtml(candidate.title)}</strong><span>${escapeHtml(candidate.description)}</span><b>${moneyWithLocal(candidate.estimatedCost)}</b>`;
        button.addEventListener("click", () => {
          selectedCandidate = candidate;
          candidatesNode.querySelectorAll(".replacement-candidate").forEach((node) => node.classList.toggle("selected", node === button));
          confirmReplacement.disabled = false;
        });
        candidatesNode.append(button);
      });
    } catch (error) { modalStatus.textContent = error.message; }
  }

  container.addEventListener("click", async (event) => {
    const removeButton = event.target.closest(".schedule-remove");
    if (removeButton) {
      const card = removeButton.closest("[data-item-id]");
      const item = itinerary.find((entry) => String(entry.itineraryItemId) === card.dataset.itemId);
      if (!item || removed) return;
      removed = { item };
      card.outerHTML = emptyMarkup(item);
      itinerary = itinerary.filter((entry) => entry !== item);
      refreshBudget();
      return;
    }
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "undo") restoreOriginal().catch((error) => { errorDisplay.textContent = error.message; errorDisplay.removeAttribute("hidden"); });
    if (action === "replace") openReplacements();
  });
  document.getElementById("replacement_modal_close")?.addEventListener("click", () => modal.close());
  confirmReplacement?.addEventListener("click", () => {
    if (!selectedCandidate) return;
    confirmReplacement.disabled = true;
    modalStatus.textContent = "Updating your itinerary…";
    chooseReplacement(selectedCandidate).catch((error) => { modalStatus.textContent = error.message; confirmReplacement.disabled = false; });
  });
  modal?.addEventListener("click", (event) => { if (event.target === modal) modal.close(); });
}
