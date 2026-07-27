import { initItineraryHeader } from "./features/itinerary.js";
import { initDestinationSearch } from "./features/destinationSearch.js";
import { initDestinationSummary } from "./features/destinationSummary.js";
import { initAuthModals } from "./features/auth.js";
import { initSiteSearch } from "./features/siteSearch.js";
import { initProfileMenu } from "./features/profileMenu.js";
import { initCurrencyConverter } from "./features/currency.js";
import { initTripLists } from "./features/tripList.js";
import { initDatabaseItinerary } from "./features/databaseItinerary.js";
import { initFlightRecommendation } from "./features/flightRecommendation.js";
import { initItineraryAdvisories } from "./features/itineraryAdvisories.js";
import { initAccommodationRecommendation } from "./features/accommodationRecommendation.js";

document.addEventListener("DOMContentLoaded", () => {
    initTripLists();
    initItineraryHeader();
    initDatabaseItinerary();
    initDestinationSearch();
    initDestinationSummary();
    initAuthModals();
    initSiteSearch();
    initProfileMenu();
    initCurrencyConverter();
    initFlightRecommendation();
    initItineraryAdvisories();
    initAccommodationRecommendation();
});
