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
import { initNotifications } from "./features/notifications.js";
import { initExpenses } from "./features/expenses.js";
import { initProfile } from "./features/profile.js";
import { initDashboard } from "./features/dashboard.js";

// Every page loads this same bundle, so most of these features find none of
// their markup on any given page. Isolating each one keeps a failure in a
// feature that doesn't belong to this page from taking down the ones that do
// — the navbar profile menu in particular, which every page needs.
const FEATURES = [
    initTripLists,
    initItineraryHeader,
    initDatabaseItinerary,
    initDestinationSearch,
    initDestinationSummary,
    initAuthModals,
    initSiteSearch,
    initProfileMenu,
    initCurrencyConverter,
    initFlightRecommendation,
    initItineraryAdvisories,
    initAccommodationRecommendation,
    initNotifications,
    initExpenses,
    initProfile,
    initDashboard,
];

document.addEventListener("DOMContentLoaded", async () => {
    for (const init of FEATURES) {
        try {
            // initItineraryHeader hydrates the selected trip; awaiting it
            // (a no-op await for the sync features) lets flight,
            // accommodation, and budget components read that context.
            await init();
        } catch (error) {
            console.error(`${init.name} failed to initialize:`, error);
        }
    }
});
