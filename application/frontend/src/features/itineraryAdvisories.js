import {
  deleteTripInterest,
  fetchTripAdvisories,
  fetchTripInterests,
} from "../api/client.js";

function normalized(value) {
  return String(value || "").trim().toLocaleLowerCase();
}

function updateStoredInterests(tripId, removedKeyword) {
  try {
    const saved = JSON.parse(sessionStorage.getItem("voyagoInterests") || "[]");
    sessionStorage.setItem("voyagoInterests", JSON.stringify(saved.filter((item) => normalized(item) !== normalized(removedKeyword))));
    const contextKey = `voyagoTripContext:${tripId}`;
    const context = JSON.parse(localStorage.getItem(contextKey) || "{}");
    const interests = Array.isArray(context.interests) ? context.interests : [];
    localStorage.setItem(contextKey, JSON.stringify({
      ...context,
      interests: interests.filter((item) => normalized(item) !== normalized(removedKeyword)),
    }));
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
    button.textContent = "Opening loading page...";
    if (message) message.textContent = "Removing the flagged interest...";
    try {
      const interests = await fetchTripInterests(tripId);
      const matched = interests.find((item) => normalized(item.keyword) === normalized(warning.interest));
      if (!matched) throw new Error("The flagged interest is no longer attached to this trip.");
      await deleteTripInterest(tripId, matched.tripInterestId);
      updateStoredInterests(tripId, matched.keyword);
      sessionStorage.setItem("voyagoRebuildJob", JSON.stringify({ tripId, removedInterest: matched.keyword }));
      window.location.href = "./Loading.html?mode=rebuild";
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
