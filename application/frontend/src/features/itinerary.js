export function initItineraryHeader() {
    const header = document.getElementById("itinerary_header");
    if (!header) return;

    const urlParams = new URLSearchParams(window.location.search);
    const destination = urlParams.get("destination") || sessionStorage.getItem("voyagoDestination") || "";
    const rawBudget = urlParams.get("budget") || sessionStorage.getItem("voyagoBudget") || "";
    const currentLocation = urlParams.get("currentLocation") || sessionStorage.getItem("voyagoCurrentLocation") || "";
    const travelers = urlParams.get("travelers") || sessionStorage.getItem("voyagoTravelers") || "";
    const budgetNumber = Number(String(rawBudget).replace(/[^0-9.]/g, ""));
    const budget = Number.isFinite(budgetNumber) && budgetNumber > 0
        ? `$${budgetNumber.toLocaleString("en-US")}`
        : "Not set";

    if (destination) sessionStorage.setItem("voyagoDestination", destination);
    if (budgetNumber > 0) sessionStorage.setItem("voyagoBudget", String(budgetNumber));
    if (currentLocation) sessionStorage.setItem("voyagoCurrentLocation", currentLocation);
    if (travelers) sessionStorage.setItem("voyagoTravelers", travelers);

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
