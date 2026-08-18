import { createContext, useCallback, useMemo, useState } from "react";

// Keys the trip wizard accumulates across Destination -> Budget -> Interest ->
// Others, mirrored 1:1 with sessionStorage. The mirror outlived the legacy
// pages that needed it: the loading page reads voyagoPendingTrip on a fresh
// mount, and a reload of any wizard step must not lose what was entered.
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

// Starting a new trip must not inherit the previous trip's answers. These keys
// can't simply be cleared when a trip finishes, since the loading and itinerary pages
// read voyagoBudget/voyagoTravelers/voyagoStartDate/voyagoEndDate right after -
// so clear on entry to the wizard instead, gated on voyagoTripId (only set once
// a trip has actually been created or opened, i.e. "a previous trip happened").
function readInitialState() {
    if (sessionStorage.getItem("voyagoTripId")) {
        WIZARD_KEYS.forEach((key) => sessionStorage.removeItem(key));
    }
    return {
        destination: sessionStorage.getItem("voyagoDestination") || "",
        destinationId: sessionStorage.getItem("voyagoDestinationId") || "",
        budget: Number(sessionStorage.getItem("voyagoBudget")) || 0,
        interests: JSON.parse(sessionStorage.getItem("voyagoInterests") || "[]"),
        startDate: sessionStorage.getItem("voyagoStartDate") || "",
        endDate: sessionStorage.getItem("voyagoEndDate") || "",
        travelers: Number(sessionStorage.getItem("voyagoTravelers")) || 1,
        locationCity: sessionStorage.getItem("voyagoCurrentLocationCity") || "",
        locationRegion: sessionStorage.getItem("voyagoCurrentLocationRegion") || "",
        locationZip: sessionStorage.getItem("voyagoCurrentLocationZip") || "",
    };
}

export const WizardContext = createContext(null);

export function WizardProvider({ children }) {
    const [state, setState] = useState(readInitialState);

    const setDestination = useCallback((name, destinationId) => {
        sessionStorage.setItem("voyagoDestination", name);
        sessionStorage.setItem("voyagoDestinationId", String(destinationId));
        setState((current) => ({ ...current, destination: name, destinationId: String(destinationId) }));
    }, []);

    const setBudget = useCallback((amount) => {
        sessionStorage.setItem("voyagoBudget", String(amount));
        setState((current) => ({ ...current, budget: amount }));
    }, []);

    const setInterests = useCallback((interests) => {
        sessionStorage.setItem("voyagoInterests", JSON.stringify(interests));
        setState((current) => ({ ...current, interests }));
    }, []);

    const setTripDetails = useCallback(({ startDate, endDate, travelers, locationCity, locationRegion, locationZip }) => {
        sessionStorage.setItem("voyagoStartDate", startDate);
        sessionStorage.setItem("voyagoEndDate", endDate);
        sessionStorage.setItem("voyagoTravelers", String(travelers));
        sessionStorage.setItem("voyagoCurrentLocationCity", locationCity);
        sessionStorage.setItem("voyagoCurrentLocationRegion", locationRegion);
        sessionStorage.setItem("voyagoCurrentLocationZip", locationZip);
        sessionStorage.setItem("voyagoCurrentLocation", [locationCity, locationRegion, locationZip].join(", "));
        setState((current) => ({ ...current, startDate, endDate, travelers, locationCity, locationRegion, locationZip }));
    }, []);

    const value = useMemo(
        () => ({ ...state, setDestination, setBudget, setInterests, setTripDetails }),
        [state, setDestination, setBudget, setInterests, setTripDetails],
    );

    return <WizardContext.Provider value={value}>{children}</WizardContext.Provider>;
}
