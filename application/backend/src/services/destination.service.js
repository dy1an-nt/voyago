const pool = require("../db/pool");
const { defaultNominatimAdapter } = require("../adapters/nominatim.adapter");
const { createExchangeRateAdapter } = require("../adapters/exchangeRate.adapter");
const placeCacheService = require("./placeCache.service");

const MAX_RESULTS = 50;
const LIVE_SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const liveSearchCache = new Map();

// Ranking tiers: exact name > prefix match > substring match > country
// (Country.name, via Destination.country_id) match, alphabetical
// tiebreak within each tier. Destination.city is indexed (DESTINATION_NAME_idx)
// to keep the exact/prefix tiers fast; substring/country tiers still require a scan.
async function search(q, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT destinationId, name, locationName, latitude, longitude, countryName, countryCode
     FROM (
       SELECT d.destination_id AS destinationId, d.city AS name, d.location_name AS locationName,
              d.latitude, d.longitude, c.name AS countryName, c.country_code AS countryCode,
         CASE
           WHEN LOWER(d.city) = LOWER(?) THEN 1
           WHEN LOWER(d.city) LIKE LOWER(CONCAT(?, '%')) THEN 2
           WHEN LOWER(d.city) LIKE LOWER(CONCAT('%', ?, '%')) THEN 3
           WHEN LOWER(c.name) LIKE LOWER(CONCAT('%', ?, '%')) THEN 4
           ELSE 5
         END AS rank_tier
       FROM Destination d
       JOIN Country c ON c.country_id = d.country_id
       WHERE LOWER(d.city) LIKE LOWER(CONCAT('%', ?, '%'))
          OR LOWER(c.name) LIKE LOWER(CONCAT('%', ?, '%'))
     ) ranked
     ORDER BY rank_tier ASC, name ASC
     LIMIT ${MAX_RESULTS}`,
    [q, q, q, q, q, q]
  );
  return rows;
}

async function searchLive(q, deps = {}) {
  const {
    dbPool = pool,
    nominatimAdapter = defaultNominatimAdapter,
    upsertDestination = placeCacheService.upsertDestination,
    limit = 5,
    cache = liveSearchCache,
    cacheTtlMs = LIVE_SEARCH_CACHE_TTL_MS,
    now = Date.now,
  } = deps;

  const cacheKey = `${limit}:${q.trim().toLocaleLowerCase("en-US")}`;
  const cached = cache.get(cacheKey);
  if (cached && now() - cached.savedAt < cacheTtlMs) {
    return { results: cached.results, source: "cache" };
  }
  if (cached) cache.delete(cacheKey);

  let places;
  try {
    places = await nominatimAdapter.searchPlaces(q, limit);
  } catch (err) {
    return { results: await search(q, dbPool), source: "cache" };
  }

  const results = [];
  const seen = new Set();
  for (const place of places) {
    const destination = await upsertDestination(place, dbPool);
    if (!destination || seen.has(destination.destinationId)) continue;
    seen.add(destination.destinationId);
    results.push(destination);
  }
  cache.set(cacheKey, { results, savedAt: now() });
  return { results, source: "live" };
}

const MAX_POPULAR_RESULTS = 5;

// no popularity column yet, so rank by how often each city shows up
async function getPopular(limit = MAX_POPULAR_RESULTS) {
  const [rows] = await pool.execute(
    `SELECT d.destination_id AS destinationId, d.city AS name, d.location_name AS locationName,
            d.latitude, d.longitude, c.name AS countryName, c.country_code AS countryCode
     FROM Destination d
     JOIN Country c ON c.country_id = d.country_id
     JOIN (
       SELECT city, country_id, COUNT(*) AS popularity, MIN(destination_id) AS repId
       FROM Destination
       GROUP BY city, country_id
     ) counts ON counts.repId = d.destination_id
     ORDER BY counts.popularity DESC, d.city ASC
     LIMIT ${Number(limit)}`
  );
  return rows;
}

async function getSummaryByName(name) {
  const [rows] = await pool.execute(
    `SELECT d.destination_id AS destinationId, d.city AS name, d.location_name AS locationName,
            d.latitude, d.longitude, d.advisory_level AS advisoryLevel, c.name AS countryName,
            s.summary, s.readiness_notes AS readinessNotes
     FROM Destination d
     JOIN Country c ON c.country_id = d.country_id
     LEFT JOIN DestinationSummary s ON s.destination_id = d.destination_id
     WHERE LOWER(d.city) = LOWER(?)
     LIMIT 1`,
    [name]
  );
  const row = rows[0];
  if (!row) return null;

  // mysql2 returns DECIMAL columns as strings; coerce for callers that do math on them.
  return {
    ...row,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    advisoryLevel: row.advisoryLevel == null ? null : Number(row.advisoryLevel),
  };
}

const DEFAULT_HOME_CURRENCY_CODE = "USD";

async function getCoordinates(destination, nominatimAdapter) {
  if (destination.latitude != null && destination.longitude != null) {
    return { latitude: Number(destination.latitude), longitude: Number(destination.longitude), source: "db" };
  }

  // Not every Destination row has been backfilled with lat/long yet - geocode
  // on demand so the endpoint still returns coordinates in the meantime.
  const geocoded = await nominatimAdapter.geocode(`${destination.name}, ${destination.countryName}`);
  if (!geocoded) return null;

  return { latitude: geocoded.latitude, longitude: geocoded.longitude, source: "geocoded" };
}

async function getCurrency(destination, homeCurrencyCode, exchangeRateAdapter) {
  if (!destination.currencyCode) return null;

  if (destination.currencyCode === homeCurrencyCode) {
    return { code: destination.currencyCode, homeCurrencyCode, exchangeRate: 1, fetchedAt: null };
  }

  const { rates, fetchedAt } = await exchangeRateAdapter.getRates(homeCurrencyCode);
  return { code: destination.currencyCode, homeCurrencyCode, exchangeRate: rates[destination.currencyCode] ?? null, fetchedAt };
}

async function getCurrencyOrNull(destination, homeCurrencyCode, exchangeRateAdapter) {
  try {
    return await getCurrency(destination, homeCurrencyCode, exchangeRateAdapter);
  } catch (err) {
    return null;
  }
}

// Seeded from health_safety_seeds.sql with real CDC and State Department data.
// Both lists can legitimately come back empty - not every country has a
// published advisory - and the data goes stale, so keep showing sourceUrl.
async function getSafetyAdvisories(countryId, dbPool) {
  const [rows] = await dbPool.execute(
    `SELECT safety_advisory_id AS safetyAdvisoryId, advisory_level AS advisoryLevel,
            advisory_title AS advisoryTitle, description, source_url AS sourceUrl, retrieved_at AS retrievedAt
     FROM SafetyAdvisory
     WHERE country_id = ?
     ORDER BY advisory_level DESC, retrieved_at DESC`,
    [countryId]
  );
  return rows;
}

async function getHealthRequirements(countryId, dbPool) {
  const [rows] = await dbPool.execute(
    `SELECT health_requirement_id AS healthRequirementId, requirement_name AS requirementName,
            description, is_required AS isRequired, source_url AS sourceUrl, retrieved_at AS retrievedAt
     FROM HealthRequirement
     WHERE country_id = ?
     ORDER BY is_required DESC, requirement_name ASC`,
    [countryId]
  );
  return rows.map((row) => ({ ...row, isRequired: Boolean(row.isRequired) }));
}

async function getReadinessByName(name, deps = {}) {
  const {
    dbPool = pool,
    nominatimAdapter = defaultNominatimAdapter,
    exchangeRateAdapter = createExchangeRateAdapter(),
    homeCurrencyCode = DEFAULT_HOME_CURRENCY_CODE,
  } = deps;

  const [rows] = await dbPool.execute(
    `SELECT d.destination_id AS destinationId, d.city AS name, d.location_name AS locationName,
            d.latitude, d.longitude, d.country_id AS countryId,
            c.name AS countryName, c.country_code AS countryCode, c.currency_code AS currencyCode
     FROM Destination d
     JOIN Country c ON c.country_id = d.country_id
     WHERE LOWER(d.city) = LOWER(?)
     LIMIT 1`,
    [name]
  );
  const destination = rows[0];
  if (!destination) return null;

  const [coordinates, currency, safetyAdvisories, healthRequirements] = await Promise.all([
    getCoordinates(destination, nominatimAdapter),
    getCurrencyOrNull(destination, homeCurrencyCode, exchangeRateAdapter),
    getSafetyAdvisories(destination.countryId, dbPool),
    getHealthRequirements(destination.countryId, dbPool),
  ]);

  return {
    destinationId: destination.destinationId,
    name: destination.name,
    locationName: destination.locationName,
    countryName: destination.countryName,
    countryCode: destination.countryCode,
    coordinates,
    currency,
    safetyAdvisories,
    healthRequirements,
  };
}

module.exports = {
  search,
  searchLive,
  getPopular,
  getSummaryByName,
  getReadinessByName,
  getSafetyAdvisories,
  getHealthRequirements,
};
