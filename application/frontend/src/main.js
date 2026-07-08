import { initItineraryHeader } from "./features/itinerary.js";
import { initDestinationSearch } from "./features/destinationSearch.js";
import { initAuthModals } from "./features/auth.js";

document.addEventListener("DOMContentLoaded", () => {
    initItineraryHeader();
    initDestinationSearch();
    initAuthModals();
});
