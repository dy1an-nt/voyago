import { fetchDatabaseTrip, fetchTripBudget, fetchTripInterests } from "../api/client.js";

function readTripContext(tripId) {
    if (!tripId) return {};
    try {
        return JSON.parse(localStorage.getItem(`voyagoTripContext:${tripId}`) || "{}") || {};
    } catch {
        return {};
    }
}

function descriptionContext(description) {
    const text = String(description || "");
    return {
        travelers: Number(text.match(/for\s+(\d+)\s+traveler/i)?.[1]) || undefined,
        currentLocation: text.match(/\sfrom\s(.+?)\.?$/i)?.[1]?.replace(/\.$/, ""),
    };
}

export async function initItineraryHeader() {
    const header = document.getElementById("itinerary_header");
    const summary = document.querySelector(".summary-grid");
    if (!header && !summary) return;

    const urlParams = new URLSearchParams(window.location.search);
    const tripId = urlParams.get("tripId") || sessionStorage.getItem("voyagoTripId");
    const stored = readTripContext(tripId);
    let database = {};
    let databaseBudget = null;
    let databaseInterests = [];
    let databaseInterestsLoaded = false;
    if (tripId && localStorage.getItem("token")) {
        const [tripResult, budgetResult, interestResult] = await Promise.allSettled([
            fetchDatabaseTrip(tripId),
            fetchTripBudget(tripId),
            fetchTripInterests(tripId),
        ]);
        if (tripResult.status === "fulfilled") database = tripResult.value;
        if (budgetResult.status === "fulfilled") databaseBudget = budgetResult.value;
        if (interestResult.status === "fulfilled") {
            databaseInterests = interestResult.value;
            databaseInterestsLoaded = true;
        }
    }
    const inferred = descriptionContext(database.description);
    const destination = database.destinations?.[0]?.city || stored.destination || urlParams.get("destination") || "";
    const rawBudget = databaseBudget?.budgetCeiling ?? stored.budget ?? urlParams.get("budget") ?? "";
    const currentLocation = stored.currentLocation || inferred.currentLocation || urlParams.get("currentLocation") || "";
    const travelers = stored.travelers || inferred.travelers || urlParams.get("travelers") || "";
    const startDate = String(database.startDate || stored.startDate || urlParams.get("startDate") || "").slice(0, 10);
    const endDate = String(database.endDate || stored.endDate || urlParams.get("endDate") || "").slice(0, 10);
    const interests = databaseInterestsLoaded
        ? databaseInterests.map((item) => item.keyword).filter(Boolean)
        : (stored.interests || []);
    const budgetNumber = Number(String(rawBudget).replace(/[^0-9.]/g, ""));
    const budget = Number.isFinite(budgetNumber) && budgetNumber > 0
        ? `$${budgetNumber.toLocaleString("en-US")}`
        : "Not set";

    if (destination) sessionStorage.setItem("voyagoDestination", destination);
    if (budgetNumber > 0) sessionStorage.setItem("voyagoBudget", String(budgetNumber));
    if (currentLocation) sessionStorage.setItem("voyagoCurrentLocation", currentLocation);
    if (travelers) sessionStorage.setItem("voyagoTravelers", travelers);
    if (startDate) sessionStorage.setItem("voyagoStartDate", startDate);
    if (endDate) sessionStorage.setItem("voyagoEndDate", endDate);
    if (interests.length) sessionStorage.setItem("voyagoInterests", JSON.stringify(interests));
    if (tripId) {
        sessionStorage.setItem("voyagoTripId", String(tripId));
        localStorage.setItem(`voyagoTripContext:${tripId}`, JSON.stringify({
            ...stored, destination, budget: budgetNumber || stored.budget,
            travelers: Number(travelers) || stored.travelers,
            currentLocation, startDate, endDate,
            interests,
        }));
    }

    if (header) {
        header.textContent = "";
        header.append("Destination: ");
        const destinationValue = document.createElement("span");
        destinationValue.className = "highlight";
        destinationValue.textContent = destination || "Not set";
        header.append(destinationValue, " | Budget: ");
        const budgetValue = document.createElement("span");
        budgetValue.className = "highlight";
        budgetValue.textContent = budget;
        header.append(budgetValue, " | Number of Travelers: ");
        const travelersValue = document.createElement("span");
        travelersValue.className = "highlight";
        travelersValue.textContent = travelers || "Not set";
        header.append(travelersValue, " | Current Location: ");
        const locationValue = document.createElement("span");
        locationValue.className = "highlight";
        locationValue.textContent = currentLocation || "Not set";
        header.append(locationValue);
    }

    document.querySelectorAll("[data-destination]").forEach((node) => { node.textContent = destination || "Not set"; });
    const summaryBudget = document.getElementById("summary_budget");
    if (summaryBudget) summaryBudget.textContent = budget;
    const summaryTravelers = document.getElementById("summary_travelers");
    if (summaryTravelers) summaryTravelers.textContent = travelers || "Not set";
    const summaryLocation = document.getElementById("summary_location");
    if (summaryLocation) summaryLocation.textContent = currentLocation || "Not set";
    const summaryInterests = document.getElementById("summary_interests");
    if (summaryInterests) summaryInterests.textContent = interests.join(", ") || "None";
    const summaryDates = document.getElementById("summary_dates");
    if (summaryDates && startDate && endDate) {
        const format = (value) => new Date(`${value}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
        summaryDates.textContent = `${format(startDate)} – ${format(endDate)}`;
    }
}
