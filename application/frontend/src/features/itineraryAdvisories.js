import {
  addTripInterest,
  createItineraryItems,
  deleteItineraryItem,
  deleteTripInterest,
  fetchDatabaseTrip,
  fetchTripAdvisories,
  fetchTripInterests,
  requestTripRecommendations,
} from "../api/client.js";
import { recommendationToItem } from "./itineraryBuilder.js";

function normalized(value) {
  return String(value || "").trim().toLocaleLowerCase();
}

function replacementFor(removedKeyword) {
  return /hik|trek|mountain|walking/i.test(removedKeyword)
    ? "Museums and indoor cultural experiences"
    : "Local culture and indoor attractions";
}

function updateStoredInterests(removedKeyword, replacement) {
  try {
    const saved = JSON.parse(sessionStorage.getItem("voyagoInterests") || "[]");
    const remaining = saved.filter((item) => normalized(item) !== normalized(removedKeyword));
    if (!remaining.some((item) => normalized(item) === normalized(replacement))) remaining.push(replacement);
    sessionStorage.setItem("voyagoInterests", JSON.stringify(remaining));
  } catch {
    // The database remains authoritative if session storage is malformed.
  }
}

async function rebuildWithoutInterest({ tripId, warning, warningSection }) {
  const button = document.getElementById("rebuild_button");
  const message = document.getElementById("rebuild_message");
  if (!button || button.dataset.rebuildBound === "true") return;
  button.dataset.rebuildBound = "true";
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Rebuilding itinerary...";
    if (message) message.textContent = "Removing the flagged interest and preparing new recommendations...";
    try {
      const interests = await fetchTripInterests(tripId);
      const matched = interests.find((item) => normalized(item.keyword) === normalized(warning.interest));
      if (!matched) throw new Error("The flagged interest is no longer attached to this trip.");
      await deleteTripInterest(tripId, matched.tripInterestId);
      const replacement = replacementFor(matched.keyword);
      if (!interests.some((item) => normalized(item.keyword) === normalized(replacement))) {
        await addTripInterest(tripId, replacement);
      }
      updateStoredInterests(matched.keyword, replacement);
      warningSection.setAttribute("hidden", "");

      const [trip, result] = await Promise.all([
        fetchDatabaseTrip(tripId),
        requestTripRecommendations(tripId),
      ]);
      const recommendations = Array.isArray(result.recommendations) ? result.recommendations : [];
      if (!recommendations.length) throw new Error(result.message || "No replacement itinerary was available.");
      const destination = trip.destinations?.[0];
      const context = {
        startDate: String(trip.startDate).slice(0, 10),
        destination: destination?.city || trip.name,
        destinationId: destination?.destinationId,
      };
      const replacementItems = recommendations.map((item) => recommendationToItem(item, context));
      await createItineraryItems(tripId, replacementItems);
      await Promise.all((trip.itinerary || []).map((item) => deleteItineraryItem(tripId, item.itineraryItemId)));
      window.location.reload();
    } catch (error) {
      button.disabled = false;
      button.textContent = "Rebuild itinerary without this interest";
      if (message) message.textContent = error.message;
      const refreshed = await fetchTripAdvisories(tripId).catch(() => null);
      if (refreshed?.activityWarnings?.length) warningSection.removeAttribute("hidden");
    }
  });
}

function sourceLink(item) {
  const link = document.createElement("a");
  link.href = item.sourceUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `Source: ${item.sourceLabel}`;
  return link;
}

export async function initItineraryAdvisories() {
  const tripId = new URLSearchParams(window.location.search).get("tripId") || sessionStorage.getItem("voyagoTripId");
  if (!tripId || !localStorage.getItem("token")) return;
  const vaccinationSection = document.getElementById("vaccination_section");
  const warningSection = document.getElementById("activity_warning_section");
  vaccinationSection?.setAttribute("hidden", "");
  warningSection?.setAttribute("hidden", "");
  try {
    const advisories = await fetchTripAdvisories(tripId);
    const requirements = advisories.vaccinationRequirements || [];
    if (requirements.length && vaccinationSection) {
      const container = document.getElementById("vaccination_requirements");
      container.replaceChildren(...requirements.map((item) => {
        const block = document.createElement("div");
        const title = document.createElement("strong"); title.textContent = item.name;
        const copy = document.createElement("p"); copy.textContent = item.description;
        block.append(title, copy, sourceLink(item)); return block;
      }));
      vaccinationSection.removeAttribute("hidden");
    }
    const warning = advisories.activityWarnings?.[0];
    if (warning && warningSection) {
      warningSection.querySelector(".warning-tag").textContent = warning.interest;
      document.getElementById("activity_warning_text").textContent = warning.description;
      document.getElementById("activity_warning_text").append(" ", sourceLink(warning));
      warningSection.removeAttribute("hidden");
      await rebuildWithoutInterest({ tripId, warning, warningSection });
    }
  } catch {
    // Advisory failures stay hidden; never show an unverified generic warning.
  }
}
