const pool = require("../db/pool");

const MAX_RESULTS = 20;

// Ranking tiers: exact name > prefix match > substring match > country
// (location_name) match, alphabetical tiebreak within each tier.
// See note to DB team: destination.name should be indexed to keep the
// exact/prefix tiers fast; substring/country tiers still require a scan.
async function search(q) {
  const [rows] = await pool.execute(
    // TODO(country-entity): once Destination.location_name is replaced by a
    // Destination.country_id -> Country FK, this needs a JOIN Country c ON
    // c.country_id = Destination.country_id, and the two location_name
    // references below become c.name.
    `SELECT destination_id AS destinationId, name, location_name AS locationName,
            address, latitude, longitude
     FROM (
       SELECT destination_id, name, location_name, address, latitude, longitude,
         CASE
           WHEN LOWER(name) = LOWER(?) THEN 1
           WHEN LOWER(name) LIKE LOWER(CONCAT(?, '%')) THEN 2
           WHEN LOWER(name) LIKE LOWER(CONCAT('%', ?, '%')) THEN 3
           WHEN LOWER(location_name) LIKE LOWER(CONCAT('%', ?, '%')) THEN 4 -- TODO(country-entity): swap for c.name
           ELSE 5
         END AS rank_tier
       FROM Destination
       WHERE LOWER(name) LIKE LOWER(CONCAT('%', ?, '%'))
          OR LOWER(location_name) LIKE LOWER(CONCAT('%', ?, '%')) -- TODO(country-entity): swap for c.name
     ) ranked
     ORDER BY rank_tier ASC, name ASC
     LIMIT ${MAX_RESULTS}`,
    [q, q, q, q, q, q]
  );
  return rows;
}

module.exports = { search };
