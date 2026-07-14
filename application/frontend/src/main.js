import { initItineraryHeader } from "./features/itinerary.js";
import { initDestinationSearch } from "./features/destinationSearch.js";
import { initAuthModals } from "./features/auth.js";
import { initSiteSearch } from "./features/siteSearch.js";
import { initProfileMenu } from "./features/profileMenu.js";

document.addEventListener("DOMContentLoaded", () => {
    initItineraryHeader();
    initDestinationSearch();
    initAuthModals();
    initSiteSearch();
    initProfileMenu();
});
