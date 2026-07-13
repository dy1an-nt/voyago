const pool = require("../db/pool");

const PLANNING_STATUS_ID = 1;

const SELECT_FIELDS = `t.trip_id AS tripId, t.name, t.description,
       t.start_date AS startDate, t.end_date AS endDate,
       t.created_at AS createdAt, t.updated_at AS updatedAt,
       ts.trip_status_id AS statusId, ts.status`;

async function getById(travelerId, tripId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM Trip t
     JOIN TripStatus ts ON ts.trip_status_id = t.trip_status_id
     WHERE t.trip_owner = ? AND t.trip_id = ?`,
    [travelerId, tripId]
  );
  return rows[0] || null;
}

async function create(travelerId, { name, description, startDate, endDate }) {
  const [result] = await pool.execute(
    `INSERT INTO Trip
       (trip_owner, trip_status_id, name, description, start_date, end_date)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [travelerId, PLANNING_STATUS_ID, name, description, startDate, endDate]
  );
  return getById(travelerId, result.insertId);
}

async function listForTraveler(travelerId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM Trip t
     JOIN TripStatus ts ON ts.trip_status_id = t.trip_status_id
     WHERE t.trip_owner = ?
     ORDER BY t.created_at DESC`,
    [travelerId]
  );
  return rows;
}

module.exports = { create, listForTraveler };
