const pool = require("../db/pool");
const AppError = require("../utils/AppError");

async function listForTrip(tripId) {
  const [rows] = await pool.execute(
    `SELECT trip_interest_id AS tripInterestId, trip_id AS tripId, keyword
     FROM TripInterest
     WHERE trip_id = ?
     ORDER BY keyword ASC`,
    [tripId]
  );
  return rows;
}

async function add(tripId, keyword) {
  try {
    await pool.execute(`INSERT INTO TripInterest (trip_id, keyword) VALUES (?, ?)`, [
      tripId,
      keyword,
    ]);
  } catch (err) {
    if (err && err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Interest is already on this trip");
    }
    throw err;
  }
  return listForTrip(tripId);
}

async function remove(tripId, interestId) {
  const [result] = await pool.execute(
    `DELETE FROM TripInterest WHERE trip_id = ? AND trip_interest_id = ?`,
    [tripId, interestId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Interest not found on this trip");
  }
}

module.exports = { listForTrip, add, remove };
