import { createAuthenticatedTrip } from "./itineraryBuilder.js";
import { saveProgressiveItineraryJob } from "./progressiveItinerary.js";
import { rebuildItineraryWithoutInterest } from "./itineraryRebuilder.js";

const fill = document.getElementById("loading_progress_fill");
const progress = document.querySelector(".loading-progress");
const percent = document.getElementById("loading_percent");
const status = document.getElementById("loading_status");
const errorDisplay = document.getElementById("loading_error");
const loginLink = document.getElementById("login_to_continue");
const cancel = document.getElementById("cancel_build");
let cancelled = false;
const MINIMUM_LOADING_MS = 10000;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  const loadingStartedAt = Date.now();
  let rebuildJob;
  try {
    rebuildJob = JSON.parse(sessionStorage.getItem("voyagoRebuildJob") || "null");
  } catch {
    rebuildJob = null;
  }

  if (rebuildJob) {
    try {
      const tripId = await rebuildItineraryWithoutInterest(rebuildJob, { onProgress: updateProgress });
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
    const job = await createAuthenticatedTrip(pendingTrip, {
      onProgress: (value, message) => updateProgress(value, message),
    });
    if (cancelled) return;
    saveProgressiveItineraryJob(job);
    const remainingDisplayTime = Math.max(0, MINIMUM_LOADING_MS - (Date.now() - loadingStartedAt));
    if (remainingDisplayTime > 0) {
      updateProgress(85, "Your trip is saved. Preparing the itinerary page...");
      await wait(remainingDisplayTime);
    }
    if (cancelled) return;
    updateProgress(100, "Opening your itinerary while daily plans are prepared...");
    sessionStorage.removeItem("voyagoPendingTrip");
    window.location.href = `./Itinerary.html?tripId=${encodeURIComponent(job.tripId)}`;
  } catch (error) {
    if (cancelled) return;
    updateProgress(0, "We could not finish your itinerary.");
    errorDisplay.textContent = error.message;
    errorDisplay.hidden = false;
    cancel.textContent = "Back to trip details";
  }
}

startBuild();
