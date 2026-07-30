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
import { initProgressiveItinerary } from "./features/progressiveItinerary.js";
import { initNotifications } from "./features/notifications.js";
import { initExpenses } from "./features/expenses.js";
import { initProfile } from "./features/profile.js";
import { initDashboard } from "./features/dashboard.js";
import { initCurrencySelection } from "./features/currencySelection.js";
import { initConversionResults } from "./features/conversionResults.js";
import { initTripWizardReset } from "./features/tripWizardReset.js";

// Every page loads this same bundle, so most of these features find none of
// their markup on any given page. Isolating each one keeps a failure in a
// feature that doesn't belong to this page from taking down the ones that do
// — the navbar profile menu in particular, which every page needs.
const FEATURES = [
    // Must run first: it clears leftover wizard state, and the features below
    // read that state as they initialize.
    initTripWizardReset,
    initTripLists,
    initItineraryHeader,
    // After initItineraryHeader (it needs the hydrated trip context) and
    // before initDatabaseItinerary, which renders the days it fills in.
    initProgressiveItinerary,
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
    initCurrencySelection,
    initConversionResults,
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

// Trips.html shows an #app-loader while the page's images and styles finish
// loading; wait for the "load" event (not DOMContentLoaded) so it doesn't
// disappear before the page behind it is actually ready.
window.addEventListener("load", () => {
    const appLoader = document.getElementById("app-loader");
    if (!appLoader) return;
    appLoader.style.transition = "opacity 0.3s ease, visibility 0.3s ease";
    appLoader.style.opacity = "0";
    appLoader.style.visibility = "hidden";
    setTimeout(() => appLoader.remove(), 300);
});
