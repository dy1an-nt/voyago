const tripDestinationService = require("./tripDestination.service");
const tripInterestService = require("./tripInterest.service");
const crypto = require("node:crypto");
const pool = require("../db/pool");
const AppError = require("../utils/AppError");

const YELLOW_FEVER_ALL_ARRIVALS = new Set([
  "angola", "benin", "bolivia", "burkina faso", "burundi", "cameroon", "central african republic",
  "colombia", "cote d'ivoire", "côte d’ivoire", "democratic republic of the congo", "french guiana",
  "gabon", "ghana", "guinea", "guinea-bissau", "mali", "niger", "republic of the congo",
  "sierra leone", "south sudan", "togo", "uganda",
]);

const CDC_COLOMBIA = "https://wwwnc.cdc.gov/travel/destinations/traveler/none/colombia";
const CDC_YELLOW_FEVER = "https://www.cdc.gov/yellow-book/hcp/travel-associated-infections-diseases/yellow-fever.html";
const ITALY_HEAT = "https://www.salute.gov.it/new/it/tema/ondate-di-calore/";
const JAPAN_HEAT = "https://www.mhlw.go.jp/content/necchushoyobou_en.pdf";
const SAUDI_HAJJ_VACCINE = "https://www.moh.gov.sa/en/ministry/mediacenter/news/pages/news-2026-05-12-001.aspx";

function normalized(value) { return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
function month(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.getUTCMonth() + 1;
  const match = String(value || "").match(/^\d{4}-(\d{2})/);
  return match ? Number(match[1]) : null;
}
function overlapsNorthernSummer(startDate, endDate) {
  const start = month(startDate); const end = month(endDate);
  if (!start || !end) return false;
  const months = start <= end ? Array.from({ length: end - start + 1 }, (_, i) => start + i) : [start, end];
  return months.some((value) => value >= 6 && value <= 9);
}

function overlapsMonths(startDate, endDate, allowedMonths) {
  const start = month(startDate); const end = month(endDate);
  if (!start || !end) return false;
  const months = start <= end ? Array.from({ length: end - start + 1 }, (_, i) => start + i) : [start, end];
  return months.some((value) => allowedMonths.includes(value));
}

function evaluateAdvisories({ trip, destinations, interests }) {
  const countries = destinations.map((item) => normalized(item.countryName));
  const keywords = interests.map((item) => normalized(item.keyword));
  const vaccinationRequirements = [];
  for (const country of new Set(countries)) {
    if (!YELLOW_FEVER_ALL_ARRIVALS.has(country)) continue;
    const isColombia = country === "colombia";
    vaccinationRequirements.push({
      name: "Yellow fever vaccination certificate",
      description: isColombia
        ? "Proof of yellow fever vaccination is required for arriving travelers age 1 year and older. Requirements can change; confirm with the destination embassy and a travel-health clinician before departure."
        : "Proof of yellow fever vaccination may be required for entry. Confirm the current rule, age exemptions, and medical-waiver process before departure.",
      sourceUrl: isColombia ? CDC_COLOMBIA : CDC_YELLOW_FEVER,
      sourceLabel: "CDC Travelers’ Health",
    });
  }
  const pilgrimageInterest = interests.find((item) => /\b(hajj|umrah|pilgrimage|pilgrim)\b/.test(normalized(item.keyword)));
  if (countries.includes("saudi arabia") && pilgrimageInterest) {
    vaccinationRequirements.push({
      name: "Meningococcal vaccination",
      description: "Meningococcal vaccination is mandatory for Hajj participation. Confirm the current vaccine type, validity period, certificate, and timing requirements with Saudi authorities before travel.",
      sourceUrl: SAUDI_HAJJ_VACCINE,
      sourceLabel: "Saudi Ministry of Health",
    });
  }

  const activityWarnings = [];
  const hasHiking = keywords.some((value) => /\b(hik|trek|mountain|walking tour)/.test(value));
  const outdoorRiskPattern = /\b(hiking?|trekking?|mountains?|walking tours?|cycling|biking|running|jogging)\b/;
  const hasStrenuousOutdoorInterest = keywords.some((value) => outdoorRiskPattern.test(value));
  if (countries.includes("italy") && hasHiking && overlapsNorthernSummer(trip.startDate, trip.endDate)) {
    activityWarnings.push({
      interest: interests.find((item) => /\b(hik|trek|mountain|walking tour)/.test(normalized(item.keyword)))?.keyword || "Hiking",
      title: "Extreme-heat risk for outdoor activity",
      description: "Summer heat in Italy can make hiking and prolonged outdoor activity dangerous. Check the Ministry of Health’s city-specific heat bulletin, avoid the hottest hours, carry water, and shorten or cancel the activity when alerts are elevated.",
      severity: "High",
      sourceUrl: ITALY_HEAT,
      sourceLabel: "Italian Ministry of Health",
    });
  }
  if (countries.includes("japan") && hasStrenuousOutdoorInterest && overlapsMonths(trip.startDate, trip.endDate, [7, 8])) {
    activityWarnings.push({
      interest: interests.find((item) => outdoorRiskPattern.test(normalized(item.keyword)))?.keyword || "Outdoor activity",
      title: "Heatstroke risk for outdoor activity",
      description: "July and August are peak heatstroke months in Japan. For hiking or prolonged outdoor activity, check current Heatstroke Alerts, take frequent shaded breaks, stay hydrated, and avoid going outdoors when an alert is issued.",
      severity: "High",
      sourceUrl: JAPAN_HEAT,
      sourceLabel: "Japan Ministry of Health, Labour and Welfare",
    });
  }
  return { vaccinationRequirements, activityWarnings };
}

function warningKey(warning) {
  return crypto.createHash("sha256")
    .update(`${warning.sourceUrl}|${warning.title}|${warning.interest}`)
    .digest("hex");
}

async function listWarningStates(tripId, travelerId, dbPool = pool) {
  if (!travelerId) return [];
  const [rows] = await dbPool.execute(
    `SELECT warning_key AS warningKey, status, updated_at AS updatedAt
     FROM TravelerActivityWarningState
     WHERE trip_id = ? AND traveler_id = ?`,
    [tripId, travelerId]
  );
  return rows;
}

async function getForTrip(tripId, trip, deps = {}) {
  const [destinations, interests, states] = await Promise.all([
    (deps.listDestinations || tripDestinationService.listForTrip)(tripId),
    (deps.listInterests || tripInterestService.listForTrip)(tripId),
    listWarningStates(tripId, deps.travelerId, deps.dbPool || pool),
  ]);
  const advisories = evaluateAdvisories({ trip, destinations, interests });
  const stateByKey = new Map(states.map((state) => [state.warningKey, state]));
  return {
    ...advisories,
    activityWarnings: advisories.activityWarnings.map((warning) => {
      const key = warningKey(warning);
      const state = stateByKey.get(key);
      return { ...warning, warningKey: key, status: state?.status || "Active", updatedAt: state?.updatedAt || null };
    }),
  };
}

async function setWarningStatus(tripId, travelerId, key, status, trip, deps = {}) {
  const dbPool = deps.dbPool || pool;
  const advisories = await getForTrip(tripId, trip, { ...deps, travelerId, dbPool });
  if (!advisories.activityWarnings.some((warning) => warning.warningKey === key)) {
    throw new AppError(404, "Activity warning not found for this trip");
  }
  await dbPool.execute(
    `INSERT INTO TravelerActivityWarningState (traveler_id, trip_id, warning_key, status)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = VALUES(status), updated_at = NOW()`,
    [travelerId, tripId, key, status]
  );
  return getForTrip(tripId, trip, { ...deps, travelerId, dbPool });
}

module.exports = {
  getForTrip,
  setWarningStatus,
  listWarningStates,
  warningKey,
  evaluateAdvisories,
  overlapsNorthernSummer,
};
