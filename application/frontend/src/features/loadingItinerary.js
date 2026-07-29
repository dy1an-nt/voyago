import { buildAuthenticatedItinerary } from "./itineraryBuilder.js";
import { fetchAccommodationRecommendations, fetchRoundTripFlight } from "../api/client.js";
import { rebuildItineraryWithoutInterest } from "./itineraryRebuilder.js";

const fill = document.getElementById("loading_progress_fill");
const progress = document.querySelector(".loading-progress");
const percent = document.getElementById("loading_percent");
const status = document.getElementById("loading_status");
const errorDisplay = document.getElementById("loading_error");
const loginLink = document.getElementById("login_to_continue");
const cancel = document.getElementById("cancel_build");
let cancelled = false;
const PRESENTATION_DEADLINE_MS = 24500;

const FLIGHT_RESULT_KEY = "voyagoFlightRecommendation:v5";

function flightResultKey(tripId) {
  return `${FLIGHT_RESULT_KEY}:${tripId}`;
}

function accommodationResultKey(tripId) {
  return `voyagoAccommodationRecommendations:${tripId}`;
}

// Accommodation is a nice-to-have on top of an itinerary, not a requirement
// of one - unlike flights (which the itinerary is built around), a missing
// or unavailable hotel provider should never block finishing the trip.
// initAccommodationRecommendation() already renders nothing when
// recommendations is empty, so storing that empty result is safe.
async function prepareAccommodations(tripId, travelers = 1) {
  try {
    const result = await fetchAccommodationRecommendations(tripId, Math.max(1, Number(travelers) || 1));
    sessionStorage.setItem(accommodationResultKey(tripId), JSON.stringify(result));
  } catch (error) {
    console.error("Accommodation recommendations unavailable:", error.message);
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function settleBefore(promise, deadline) {
  const remaining = Math.max(0, deadline - Date.now());
  if (!remaining) return { timedOut: true };
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((resolve) => { timer = setTimeout(() => resolve({ timedOut: true }), remaining); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function prepareFlight(pendingTrip) {
  const request = {
    origin: pendingTrip.currentLocation,
    displayOrigin: pendingTrip.currentLocation,
    destination: pendingTrip.destination,
    departDate: pendingTrip.startDate,
    returnDate: pendingTrip.endDate,
    adults: Math.max(1, Number(pendingTrip.travelers) || 1),
  };
  let attempt = 0;
  while (!cancelled) {
    try {
      const result = await fetchRoundTripFlight(request);
      return { request, result };
    } catch (error) {
      attempt += 1;
      const retryable = error.status === 429 || error.status >= 500 || !error.status;
      if (!retryable) throw error;
      const seconds = error.retryAfter || Math.min(30, 2 ** Math.min(attempt, 5));
      await wait(seconds * 1000);
    }
  }
}

function updateProgress(value, message) {
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0));
  fill.style.width = `${safeValue}%`;
  progress.setAttribute("aria-valuenow", String(safeValue));
  percent.value = `${safeValue}%`;
  if (message) status.textContent = message;
}

cancel.addEventListener("click", () => {
  cancelled = true;
  status.textContent = "Cancelling...";
});

async function startBuild() {
  const presentationDeadline = Date.now() + PRESENTATION_DEADLINE_MS;
  let rebuildJob;
  try {
    rebuildJob = JSON.parse(sessionStorage.getItem("voyagoRebuildJob") || "null");
  } catch {
    rebuildJob = null;
  }

  if (rebuildJob) {
    try {
      const tripId = await rebuildItineraryWithoutInterest(rebuildJob, { onProgress: updateProgress });
      updateProgress(92, "Preparing accommodations...");
      await prepareAccommodations(tripId, sessionStorage.getItem("voyagoTravelers"));
      sessionStorage.removeItem("voyagoRebuildJob");
      updateProgress(100, "Your itinerary is ready!");
      window.location.href = `./Itinerary.html?tripId=${encodeURIComponent(tripId)}`;
    } catch (error) {
      updateProgress(0, "We could not update your itinerary.");
      errorDisplay.textContent = error.message;
      errorDisplay.hidden = false;
      cancel.textContent = "Back to itinerary";
      cancel.href = `./Itinerary.html?tripId=${encodeURIComponent(rebuildJob.tripId)}`;
    }
    return;
  }

  let pendingTrip;
  try {
    pendingTrip = JSON.parse(sessionStorage.getItem("voyagoPendingTrip") || "null");
  } catch (error) {
    pendingTrip = null;
  }

  if (!pendingTrip) {
    errorDisplay.textContent = "Your trip details could not be found. Please return and enter them again.";
    errorDisplay.hidden = false;
    status.textContent = "Unable to start itinerary preparation.";
    cancel.textContent = "Back to trip details";
    return;
  }

  if (!localStorage.getItem("token")) {
    localStorage.removeItem("currentUser");
    updateProgress(0, "Log in to continue preparing your itinerary.");
    errorDisplay.textContent = "Your login session is missing or expired. Log in again to continue with the trip details you already entered.";
    errorDisplay.hidden = false;
    loginLink.hidden = false;
    cancel.textContent = "Back to trip details";
    return;
  }

  try {
    sessionStorage.removeItem(FLIGHT_RESULT_KEY);
    // Flight lookup and itinerary generation are independent. Start them
    // together so provider latency does not get added after itinerary latency.
    const flightPromise = prepareFlight(pendingTrip).then(
      (prepared) => ({ error: null, prepared }),
      (error) => ({ error })
    );
    const tripId = await buildAuthenticatedItinerary(pendingTrip, {
      onProgress: (value, message) => updateProgress(Math.min(90, value), message),
    });
    if (cancelled) return;
    updateProgress(92, "Preparing flights and accommodations...");
    // prepareAccommodations never rejects (accommodation is optional), so it
    // only needs to run alongside the flight lookup, not be raced for errors.
    // Flight and accommodation are useful but should not hold the loading
    // screen past the presentation deadline. Their page components can load
    // them independently after navigation when a provider is slow.
    const optionalOutcome = await settleBefore(
      Promise.all([flightPromise, prepareAccommodations(tripId, pendingTrip.travelers)]),
      presentationDeadline
    );
    const flightOutcome = Array.isArray(optionalOutcome) ? optionalOutcome[0] : null;
    if (flightOutcome?.prepared) {
      localStorage.setItem(flightResultKey(tripId), JSON.stringify(flightOutcome.prepared));
    }
    if (cancelled) return;
    updateProgress(100, "Your itinerary is ready!");
    sessionStorage.removeItem("voyagoPendingTrip");
    window.location.href = `./Itinerary.html?tripId=${encodeURIComponent(tripId)}`;
  } catch (error) {
    if (cancelled) return;
    updateProgress(0, "We could not finish your itinerary.");
    errorDisplay.textContent = error.message;
    errorDisplay.hidden = false;
    cancel.textContent = "Back to trip details";
  }
}

startBuild();
