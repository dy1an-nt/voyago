const pool = require("../db/pool");

const MAX_RESULTS = 50;

// Ranking tiers: exact name > prefix match > substring match > country
// (Country.name, via Destination.country_id) match, alphabetical
// tiebreak within each tier. Destination.city is indexed (DESTINATION_NAME_idx)
// to keep the exact/prefix tiers fast; substring/country tiers still require a scan.
async function search(q) {
  const [rows] = await pool.execute(
    `SELECT destinationId, name, locationName, latitude, longitude, countryName
     FROM (
       SELECT d.destination_id AS destinationId, d.city AS name, d.location_name AS locationName,
              d.latitude, d.longitude, c.name AS countryName,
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

const MAX_POPULAR_RESULTS = 5;

// no popularity column yet, so rank by how often each city shows up
async function getPopular(limit = MAX_POPULAR_RESULTS) {
  const [rows] = await pool.execute(
    `SELECT d.destination_id AS destinationId, d.city AS name, d.location_name AS locationName,
            d.latitude, d.longitude, c.name AS countryName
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
            d.latitude, d.longitude, c.name AS countryName,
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
  return { ...row, latitude: Number(row.latitude), longitude: Number(row.longitude) };
}

module.exports = { search, getPopular, getSummaryByName };
