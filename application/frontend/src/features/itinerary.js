export function initItineraryHeader() {
    const header = document.getElementById("itinerary_header");
    if (!header) return;

    const urlParams = new URLSearchParams(window.location.search);
    const destination = urlParams.get("destination");

    if (destination) {
        header.innerHTML = `Destination: <span class="highlight">${destination}</span> | Budget: | Number of Travelers: | Location:`;
    }
}
