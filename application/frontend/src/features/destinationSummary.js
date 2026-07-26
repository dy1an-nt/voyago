import { fetchDestinationSummary, fetchDestinationReadiness } from "../api/client.js";

function describeAdvisory(readiness) {
    const advisory = readiness?.safetyAdvisories?.[0];
    if (!advisory) return "No active safety advisories reported.";
    return `${advisory.advisoryTitle}: ${advisory.description}`;
}

function positionSummaryConnector(globe, card, connector, latitude, longitude) {
    const row = document.querySelector(".visual-row");
    const rowRect = row.getBoundingClientRect();
    const globeRect = globe.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const globeCenterX = globeRect.left - rowRect.left + (globeRect.width / 2);
    const endY = cardRect.top - rowRect.top + (cardRect.height / 2);
    const projectedLatitude = Math.max(-90, Math.min(90, latitude));
    const startX = globeCenterX;
    const startY = globeRect.top - rowRect.top + ((90 - projectedLatitude) / 180) * globeRect.height - 2;
    const endX = cardRect.left - rowRect.left + 2;
    const deltaX = endX - startX;
    const deltaY = endY - (startY + 2);

    connector.style.setProperty("--connector-x", `${startX}px`);
    connector.style.setProperty("--connector-y", `${startY}px`);
    connector.style.setProperty("--connector-length", `${Math.hypot(deltaX, deltaY)}px`);
    connector.style.setProperty("--connector-angle", `${Math.atan2(deltaY, deltaX) * 180 / Math.PI}deg`);
    connector.dataset.latitude = latitude;
    connector.dataset.longitude = longitude;
    globe.setAttribute("aria-label", `3D globe centered on latitude ${latitude}, longitude ${longitude}`);
}

export function initDestinationSummary() {
    const summaryButton = document.getElementById("view_summary");
    const input = document.getElementById("dest_search");
    if (!summaryButton || !input) return;

    summaryButton.addEventListener("click", async () => {
        const query = input.value.trim();
        const validationMessage = document.getElementById("destination_validation");

        if (!query) {
            validationMessage.textContent = "Please choose a destination from the database suggestions.";
            input.focus();
            return;
        }

        let match;
        try {
            match = await fetchDestinationSummary(query);
        } catch (error) {
            validationMessage.textContent =
                "Could not connect to the destination database. Please make sure the backend is running.";
            return;
        }

        if (!match) {
            validationMessage.textContent = "Please choose a destination from the database suggestions.";
            input.focus();
            return;
        }

        validationMessage.textContent = match.stale ? "Showing saved data — may be out of date." : "";

        // Best-effort: readiness comes from a separate live lookup (nominatim +
        // exchange rate + advisories), so it shouldn't block the summary card
        // if it's slow or unavailable.
        const readinessPromise = fetchDestinationReadiness(query).catch(() => null);

        const globe = document.getElementById("globe");
        const texture = document.getElementById("globe_texture");
        const card = document.getElementById("summary_card");
        const connector = document.getElementById("summary_connector");

        card.classList.remove("visible");
        connector.classList.remove("visible");
        globe.classList.add("spinning");

        setTimeout(async () => {
            globe.classList.remove("spinning");
            const longitudeOffset = 142.5 - ((match.longitude + 180) / 360) * 570;
            texture.style.backgroundPosition = `${Math.round(longitudeOffset)}px center`;
            document.getElementById("summary_title").textContent = match.name;
            document.getElementById("summary_text").textContent = match.summary ||
                `${match.name} is a destination in ${match.countryName || "this region"}${match.locationName ? `, known for ${match.locationName}` : ""}.`;
            document.getElementById("summary_notes").textContent = match.readinessNotes ||
                "Review current entry requirements, local conditions, and transportation options before traveling.";
            document.getElementById("summary_advisory").textContent = describeAdvisory(await readinessPromise);
            card.classList.add("visible");
            positionSummaryConnector(globe, card, connector, match.latitude, match.longitude);
            connector.classList.add("visible");
        }, 1450);
    });
}
