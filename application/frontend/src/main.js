import { initItineraryHeader } from "./features/itinerary.js";
import { initDestinationSearch } from "./features/destinationSearch.js";
import { initDestinationSummary } from "./features/destinationSummary.js";
import { initAuthModals } from "./features/auth.js";
import { initSiteSearch } from "./features/siteSearch.js";
import { initProfileMenu } from "./features/profileMenu.js";
import { initCurrencyConverter } from "./features/currency.js";

document.addEventListener("DOMContentLoaded", () => {
    initItineraryHeader();
    initDestinationSearch();
    initDestinationSummary();
    initAuthModals();
    initSiteSearch();
    initProfileMenu();
    initCurrencyConverter();
});
