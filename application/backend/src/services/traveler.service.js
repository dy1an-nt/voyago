const pool = require("../db/pool");

async function getById(travelerId) {
  const [rows] = await pool.execute(
    `SELECT t.traveler_id AS travelerId, t.display_name AS name, t.created_at AS createdAt,
            t.email, t.username,
            p.profile_id AS profileId, p.profile_picture AS profilePicture, p.bio
     FROM Traveler t
     LEFT JOIN Profile p ON p.traveler_id = t.traveler_id
     WHERE t.traveler_id = ?`,
    [travelerId]
  );
  return rows[0] || null;
}

module.exports = { getById };
