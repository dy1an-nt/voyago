// Keys the trip wizard accumulates across Destination -> Budget -> Interest ->
// Others. voyagoTripId is deliberately included: clearing it is what stops this
// reset from firing again on a later step of the same wizard run.
const WIZARD_KEYS = [
    "voyagoDestination",
    "voyagoDestinationId",
    "voyagoBudget",
    "voyagoInterests",
    "voyagoStartDate",
    "voyagoEndDate",
    "voyagoTravelers",
    "voyagoCurrentLocation",
    "voyagoCurrentLocationCity",
    "voyagoCurrentLocationRegion",
    "voyagoCurrentLocationZip",
    "voyagoPendingTrip",
    "voyagoTripId",
];

// Starting a new trip must not inherit the previous trip's answers - planning a
// trip to Kyoto used to arrive at the Interest step with "hiking" and
// "shopping" already filled in from an earlier trip.
//
// These keys cannot simply be cleared when a trip finishes: the itinerary page
// loads straight after and reads voyagoTravelers and voyagoBudget to build the
// budget table, and voyagoStartDate/voyagoEndDate to estimate transportation.
// Clearing on completion would zero out the trip the traveler just created.
//
// So clear on entry to the first wizard step instead, gated on voyagoTripId.
// That key is only written once a trip has been created (itineraryBuilder) or
// opened (itinerary), which makes it a reliable "a previous trip happened"
// marker. Dropping it as part of the wipe means going back to this step later
// in the same wizard run finds no marker and keeps what has been typed.
export function initTripWizardReset() {
    if (!document.getElementById("dest_search")) return;
    if (!sessionStorage.getItem("voyagoTripId")) return;
    WIZARD_KEYS.forEach((key) => sessionStorage.removeItem(key));
}
