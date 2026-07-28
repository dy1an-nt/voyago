const pool = require("../db/pool");

async function getById(travelerId) {
  const [rows] = await pool.execute(
    `SELECT t.traveler_id AS travelerId, t.display_name AS name, t.created_at AS createdAt,
            t.email, t.username, t.home_currency_code AS homeCurrencyCode,
            c.name AS homeCountryName,
            p.profile_id AS profileId, p.profile_picture AS profilePicture
     FROM Traveler t
     LEFT JOIN Country c ON c.country_id = t.home_country_id
     LEFT JOIN Profile p ON p.traveler_id = t.traveler_id
     WHERE t.traveler_id = ?`,
    [travelerId]
  );
  return rows[0] || null;
}

module.exports = { getById };
