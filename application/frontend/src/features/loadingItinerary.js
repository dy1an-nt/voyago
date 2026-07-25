import { buildAuthenticatedItinerary } from "./itineraryBuilder.js";

const fill = document.getElementById("loading_progress_fill");
const progress = document.querySelector(".loading-progress");
const percent = document.getElementById("loading_percent");
const status = document.getElementById("loading_status");
const errorDisplay = document.getElementById("loading_error");
const loginLink = document.getElementById("login_to_continue");
const cancel = document.getElementById("cancel_build");
let cancelled = false;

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
    const tripId = await buildAuthenticatedItinerary(pendingTrip, { onProgress: updateProgress });
    if (cancelled) return;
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
