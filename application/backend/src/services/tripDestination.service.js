const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");

// currencyCode comes along so a trip's own payload is enough to price its
// itinerary in the destination's currency - the Country join is already here,
// and the alternative was a second round trip to /destinations/readiness.
const SELECT_FIELDS = `td.trip_destination_id AS tripDestinationId, td.trip_id AS tripId,
       td.destination_id AS destinationId, td.is_primary AS isPrimary,
       d.city, d.location_name AS locationName, d.latitude, d.longitude,
       c.name AS countryName, c.currency_code AS currencyCode`;

async function listForTrip(tripId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM TripDestination td
     JOIN Destination d ON d.destination_id = td.destination_id
     JOIN Country c ON c.country_id = d.country_id
     WHERE td.trip_id = ?
     ORDER BY td.is_primary DESC, td.trip_destination_id ASC`,
    [tripId]
  );
  return rows;
}

async function add(tripId, destinationId, isPrimary) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [destRows] = await conn.execute(
      `SELECT destination_id FROM Destination WHERE destination_id = ?`,
      [destinationId]
    );
    if (destRows.length === 0) {
      throw new AppError(404, "Destination not found");
    }

    // A trip has at most one primary destination
    if (isPrimary) {
      await conn.execute(`UPDATE TripDestination SET is_primary = 0 WHERE trip_id = ?`, [tripId]);
    }

    await conn.execute(
      `INSERT INTO TripDestination (trip_id, destination_id, is_primary) VALUES (?, ?, ?)`,
      [tripId, destinationId, isPrimary ? 1 : 0]
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err && err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Destination is already on this trip");
    }
    throw mapDbError(err);
  } finally {
    conn.release();
  }
  return listForTrip(tripId);
}

// A trip must keep at least one destination (FR 19.x). If the destination
// being removed was primary, promote the next remaining one so a trip never
// ends up with zero primary destinations.
async function remove(tripId, destinationId) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      `SELECT trip_destination_id AS tripDestinationId, destination_id AS destinationId, is_primary AS isPrimary
       FROM TripDestination WHERE trip_id = ? FOR UPDATE`,
      [tripId]
    );
    if (rows.length <= 1) {
      throw new AppError(400, "A trip must have at least one destination");
    }

    const target = rows.find((row) => row.destinationId === destinationId);
    if (!target) {
      throw new AppError(404, "Destination is not on this trip");
    }

    await conn.execute(`DELETE FROM TripDestination WHERE trip_destination_id = ?`, [
      target.tripDestinationId,
    ]);

    if (target.isPrimary) {
      const nextPrimary = rows
        .filter((row) => row.tripDestinationId !== target.tripDestinationId)
        .sort((a, b) => a.tripDestinationId - b.tripDestinationId)[0];
      await conn.execute(`UPDATE TripDestination SET is_primary = 1 WHERE trip_destination_id = ?`, [
        nextPrimary.tripDestinationId,
      ]);
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw mapDbError(err);
  } finally {
    conn.release();
  }
}

module.exports = { listForTrip, add, remove };
