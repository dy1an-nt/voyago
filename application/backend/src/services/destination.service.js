const pool = require("../db/pool");
const MAX_RESULTS = 20;

async function search(q) {
  try {
    const [rows] = await pool.execute(
      `SELECT destinationId, name, locationName, address, latitude, longitude, countryName 
       FROM (
         SELECT 
           d.destination_id AS destinationId, 
           d.name, 
           d.location_name AS locationName, 
           d.address, 
           d.latitude, 
           d.longitude, 
           c.country_name AS countryName,
           CASE 
             WHEN LOWER(d.name) = LOWER(?) THEN 1 
             WHEN LOWER(d.name) LIKE LOWER(CONCAT(?, '%')) THEN 2 
             WHEN LOWER(d.name) LIKE LOWER(CONCAT('%', ?, '%')) THEN 3 
             WHEN LOWER(c.country_name) LIKE LOWER(CONCAT('%', ?, '%')) THEN 4 
             ELSE 5 
           END AS rank_tier 
         FROM \`VoyaGoDB\`.\`Destination\` d 
         JOIN \`VoyaGoDB\`.\`Country\` c ON c.country_id = d.country_id 
         WHERE LOWER(d.name) LIKE LOWER(CONCAT('%', ?, '%')) 
            OR LOWER(c.country_name) LIKE LOWER(CONCAT('%', ?, '%'))
       ) ranked 
       ORDER BY rank_tier ASC, name ASC 
       LIMIT ${MAX_RESULTS}`,
      [q, q, q, q, q, q]
    );
    return rows;
  } catch (err) {
    console.error("SQL Search Error in destination.service.js:", err.message);
    throw err;
  }
}

module.exports = { search };
