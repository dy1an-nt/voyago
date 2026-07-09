const pool = require("../db/pool");

const PLANNING_STATUS_ID = 1;

const SELECT_FIELDS = `t.trip_id AS tripId, t.name, t.description,
       t.start_date AS startDate, t.end_date AS endDate,
       t.interest_keywords AS interestKeywords, t.traveler_count AS travelerCount,
       t.created_at AS createdAt, t.updated_at AS updatedAt,
       ts.trip_status_id AS statusId, ts.status`;

async function getById(travelerId, tripId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM Trip t
     JOIN TripStatus ts ON ts.trip_status_id = t.trip_status_id
     WHERE t.traveler_id = ? AND t.trip_id = ?`,
    [travelerId, tripId]
  );
  return rows[0] || null;
}

async function create(travelerId, { name, description, startDate, endDate, interestKeywords, travelerCount }) {
  const [result] = await pool.execute(
    `INSERT INTO Trip
       (traveler_id, trip_status_id, name, description, start_date, end_date, interest_keywords, traveler_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [travelerId, PLANNING_STATUS_ID, name, description, startDate, endDate, interestKeywords, travelerCount]
  );
  return getById(travelerId, result.insertId);
}

async function listForTraveler(travelerId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM Trip t
     JOIN TripStatus ts ON ts.trip_status_id = t.trip_status_id
     WHERE t.traveler_id = ?
     ORDER BY t.created_at DESC`,
    [travelerId]
  );
  return rows;
}

module.exports = { create, listForTraveler };
