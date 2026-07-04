const pool = require("../db/pool");

async function getById(travelerId) {
  const [rows] = await pool.execute(
    `SELECT t.traveler_id, t.name, t.age, t.created_at,
            p.profile_id, p.email, p.username, p.profile_picture, p.bio
     FROM Traveler t
     JOIN Profile p ON p.traveler_id = t.traveler_id
     WHERE t.traveler_id = ?`,
    [travelerId]
  );
  return rows[0] || null;
}

module.exports = { getById };
