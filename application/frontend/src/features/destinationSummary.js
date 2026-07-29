import { fetchDestinationSummary } from "../api/client.js";
import { truncateToSentences } from "../utils/text.js";

// Budgets tuned to what the summary card can show alongside the title and the
// advisory line. 170 rather than 150 so the longest opening sentence in the
// database (Reykjavik, 158 chars) still lands on a sentence boundary instead
// of an ellipsis. Measured across the longest summaries (Kathmandu 428, Cairo
// 386, Reykjavik 310): none overflow, so the card does not scroll in practice
// - and it scrolls rather than spilling if a future summary runs longer. The
// full text stays in the database and on the API response; only this panel's
// rendering is shortened.
const SUMMARY_MAX_CHARS = 170;
const NOTES_MAX_CHARS = 110;

const ADVISORY_LABELS = {
    1: "Exercise Normal Precautions",
    2: "Exercise Increased Caution",
    3: "Reconsider Travel",
    4: "Do Not Travel",
};

function describeAdvisory(level) {
    return ADVISORY_LABELS[level]
        ? `U.S. Department of State — Level ${level}: ${ADVISORY_LABELS[level]}`
        : "U.S. Department of State advisory not applicable.";
}

function positionSummaryConnector(globe, card, connector, latitude, longitude) {
    const row = document.querySelector(".visual-row");
    const rowRect = row.getBoundingClientRect();
    const globeRect = globe.getBoundingClientRect();
    const globeCenterX = globeRect.left - rowRect.left + (globeRect.width / 2);
    const projectedLatitude = Math.max(-90, Math.min(90, latitude));
    const startX = globeCenterX;
    const startY = globeRect.top - rowRect.top + ((90 - projectedLatitude) / 180) * globeRect.height - 2;
    // offset*, not getBoundingClientRect(): this runs while the card is still
    // playing its entrance transition (translateX(20px) -> none), and a client
    // rect includes that transform, so the line was aimed ~20px right of where
    // the card settles and stopped short of its edge. offsetLeft/Top/Height are
    // layout values relative to .visual-row (the card's offset parent) and
    // ignore transforms, so the line lands on the card's final position.
    const endX = card.offsetLeft + 2;
    const endY = card.offsetTop + (card.offsetHeight / 2);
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
            const summary = match.summary ||
                `${match.name} is a destination in ${match.countryName || "this region"}${match.locationName ? `, known for ${match.locationName}` : ""}.`;
            const notes = match.readinessNotes ||
                "Review current entry requirements, local conditions, and transportation options before traveling.";
            document.getElementById("summary_text").textContent =
                truncateToSentences(summary, SUMMARY_MAX_CHARS);
            document.getElementById("summary_notes").textContent =
                truncateToSentences(notes, NOTES_MAX_CHARS);
            document.getElementById("summary_advisory").textContent = describeAdvisory(match.advisoryLevel);
            card.classList.add("visible");
            positionSummaryConnector(globe, card, connector, match.latitude, match.longitude);
            connector.classList.add("visible");
        }, 1450);
    });
}
