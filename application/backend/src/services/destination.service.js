const pool = require("../db/pool");

const MAX_RESULTS = 20;

// Ranking tiers: exact name > prefix match > substring match > country
// (Country.country_name, via Destination.country_id) match, alphabetical
// tiebreak within each tier. Destination.city is indexed (IDX_DESTINATION_NAME)
// to keep the exact/prefix tiers fast; substring/country tiers still require a scan.
async function search(q) {
  const [rows] = await pool.execute(
    `SELECT destinationId, name, locationName, latitude, longitude, countryName
     FROM (
       SELECT d.destination_id AS destinationId, d.city AS name, d.location_name AS locationName,
              d.latitude, d.longitude, c.country_name AS countryName,
         CASE
           WHEN LOWER(d.city) = LOWER(?) THEN 1
           WHEN LOWER(d.city) LIKE LOWER(CONCAT(?, '%')) THEN 2
           WHEN LOWER(d.city) LIKE LOWER(CONCAT('%', ?, '%')) THEN 3
           WHEN LOWER(c.country_name) LIKE LOWER(CONCAT('%', ?, '%')) THEN 4
           ELSE 5
         END AS rank_tier
       FROM Destination d
       JOIN Country c ON c.country_id = d.country_id
       WHERE LOWER(d.city) LIKE LOWER(CONCAT('%', ?, '%'))
          OR LOWER(c.country_name) LIKE LOWER(CONCAT('%', ?, '%'))
     ) ranked
     ORDER BY rank_tier ASC, name ASC
     LIMIT ${MAX_RESULTS}`,
    [q, q, q, q, q, q]
  );
  return rows;
}

module.exports = { search };
