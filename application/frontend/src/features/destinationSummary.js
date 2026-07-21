import destinationSeedsSql from "../../../backend/database/destination_seeds.sql?raw";
import { normalizeDestinationName } from "../utils/text.js";

function extractInsertValues(sql, tableName) {
    const insertMarker = `INSERT INTO \`VoyaGoDB\`.\`${tableName}\``;
    const insertStart = sql.indexOf(insertMarker);
    if (insertStart === -1) throw new Error(`Missing ${tableName} seed data.`);

    const valuesStart = sql.indexOf("VALUES", insertStart);
    const valuesEnd = sql.indexOf("\nAS new", valuesStart);
    if (valuesStart === -1 || valuesEnd === -1) {
        throw new Error(`Could not read ${tableName} seed values.`);
    }

    return sql.slice(valuesStart + "VALUES".length, valuesEnd);
}

function parseSqlTuples(valuesSql) {
    const rows = [];
    let row = null;
    let token = "";
    let tokenWasQuoted = false;
    let inString = false;

    function finishToken() {
        const trimmed = token.trim();
        let value;

        if (tokenWasQuoted) value = token;
        else if (/^null$/i.test(trimmed)) value = null;
        else value = Number(trimmed);

        row.push(value);
        token = "";
        tokenWasQuoted = false;
    }

    for (let index = 0; index < valuesSql.length; index += 1) {
        const character = valuesSql[index];

        if (inString) {
            if (character === "'" && valuesSql[index + 1] === "'") {
                token += "'";
                index += 1;
            } else if (character === "'") {
                inString = false;
            } else {
                token += character;
            }
            continue;
        }

        if (character === "'") {
            inString = true;
            tokenWasQuoted = true;
        } else if (character === "(") {
            row = [];
            token = "";
            tokenWasQuoted = false;
        } else if (character === "," && row) {
            finishToken();
        } else if (character === ")" && row) {
            finishToken();
            rows.push(row);
            row = null;
        } else if (row) {
            token += character;
        }
    }

    return rows;
}

function loadDestinationDetails() {
    const destinations = parseSqlTuples(extractInsertValues(destinationSeedsSql, "Destination"));
    const summaries = parseSqlTuples(extractInsertValues(destinationSeedsSql, "DestinationSummary"));
    const summariesByDestinationId = new Map(
        summaries.map(([, destinationId, summary, readinessNotes]) => [
            destinationId,
            { summary, readinessNotes },
        ]),
    );

    return destinations.map(([id, , name, locationName, latitude, longitude]) => ({
        id,
        name,
        locationName,
        latitude,
        longitude,
        ...summariesByDestinationId.get(id),
    }));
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

    const destinationDetails = loadDestinationDetails();

    summaryButton.addEventListener("click", () => {
        const normalizedInput = normalizeDestinationName(input.value);
        const match = destinationDetails.find(
            (destination) => normalizeDestinationName(destination.name) === normalizedInput,
        );

        if (!match) {
            document.getElementById("destination_validation").textContent =
                "Please choose a destination from the database suggestions.";
            input.focus();
            return;
        }

        const globe = document.getElementById("globe");
        const texture = document.getElementById("globe_texture");
        const card = document.getElementById("summary_card");
        const connector = document.getElementById("summary_connector");

        card.classList.remove("visible");
        connector.classList.remove("visible");
        globe.classList.add("spinning");

        setTimeout(() => {
            globe.classList.remove("spinning");
            const longitudeOffset = 142.5 - ((match.longitude + 180) / 360) * 570;
            texture.style.backgroundPosition = `${Math.round(longitudeOffset)}px center`;
            document.getElementById("summary_title").textContent = match.name;
            document.getElementById("summary_text").textContent = match.summary;
            document.getElementById("summary_notes").textContent = match.readinessNotes;
            card.classList.add("visible");
            positionSummaryConnector(globe, card, connector, match.latitude, match.longitude);
            connector.classList.add("visible");
        }, 1450);
    });
}
