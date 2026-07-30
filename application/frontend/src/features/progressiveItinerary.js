import { populateAuthenticatedItinerary } from "./itineraryBuilder.js";

const JOB_KEY = "voyagoProgressiveItineraryJob";

export function saveProgressiveItineraryJob(job) {
  sessionStorage.setItem(JOB_KEY, JSON.stringify(job));
}

export function readProgressiveItineraryJob() {
  try { return JSON.parse(sessionStorage.getItem(JOB_KEY) || "null"); } catch { return null; }
}

export function initProgressiveItinerary() {
  const job = readProgressiveItineraryJob();
  const pageTripId = new URLSearchParams(location.search).get("tripId");
  if (!job || String(job.tripId) !== String(pageTripId)) return;
  const status = document.getElementById("itinerary_loading");
  status?.removeAttribute("hidden");
  if (status) status.textContent = "Finding specific activities and restaurants…";
  populateAuthenticatedItinerary(job, {
    onProgress: (_value, message) => {
      status?.removeAttribute("hidden");
      if (status && message) status.textContent = message;
    },
  }).then(() => {
    sessionStorage.removeItem(JOB_KEY);
    document.dispatchEvent(new CustomEvent("voyago:itinerary-ready"));
  }).catch((error) => {
    const display = document.getElementById("itinerary_error");
    if (display) { display.textContent = error.message; display.removeAttribute("hidden"); }
    if (status) status.textContent = "Daily-plan generation could not finish.";
  });
}
