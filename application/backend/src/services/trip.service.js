const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");
const itineraryService = require("./itinerary.service");
const tripDestinationService = require("./tripDestination.service");
const notificationService = require("./notification.service");

const PLANNING_STATUS_ID = 1;

const SELECT_FIELDS = `t.trip_id AS tripId, t.name, t.description,
       t.start_date AS startDate, t.end_date AS endDate, t.notes,
       t.created_at AS createdAt, t.updated_at AS updatedAt,
       ts.trip_status_id AS statusId, ts.status`;

// camelCase field -> column for PATCH /trips/:id
const COLUMN_MAP = {
  name: "name",
  description: "description",
  startDate: "start_date",
  endDate: "end_date",
  notes: "notes",
};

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

// Shared ownership gate: itinerary, destinations, interests (and later
// budget/expenses) all call this before touching a trip's children.
// Returns 404 (not 403) so non-owners can't probe which trip ids exist.
async function assertOwned(travelerId, tripId) {
  const trip = await getById(travelerId, tripId);
  if (!trip) {
    throw new AppError(404, "Trip not found");
  }
  return trip;
}

// Trip + destinations + itinerary in one payload for detail views.
async function getDetail(travelerId, tripId) {
  const trip = await assertOwned(travelerId, tripId);
  const [destinations, itinerary] = await Promise.all([
    tripDestinationService.listForTrip(tripId),
    itineraryService.listForTrip(tripId),
  ]);
  return { ...trip, destinations, itinerary };
}

// FR 19.1: a Trip must be created with a Destination. ItineraryItems are
// optional at creation time; when given, they're inserted in the same
// transaction as the trip and destination — either the whole thing exists or
// none of it does.
async function create(travelerId, { name, description, startDate, endDate, destinationId, itineraryItems = [] }) {
  const conn = await pool.getConnection();
  let tripId;
  try {
    await conn.beginTransaction();

    const [destRows] = await conn.execute(
      `SELECT destination_id FROM Destination WHERE destination_id = ?`,
      [destinationId]
    );
    if (destRows.length === 0) {
      throw new AppError(404, "Destination not found");
    }

    const [tripResult] = await conn.execute(
      `INSERT INTO Trip
         (trip_owner, trip_status_id, name, description, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [travelerId, PLANNING_STATUS_ID, name, description, startDate, endDate]
    );
    tripId = tripResult.insertId;

    await conn.execute(
      `INSERT INTO TripDestination (trip_id, destination_id, is_primary) VALUES (?, ?, 1)`,
      [tripId, destinationId]
    );

    for (const item of itineraryItems) {
      await itineraryService.insertItem(conn, tripId, item);
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw mapDbError(err);
  } finally {
    conn.release();
  }

  await notificationService.notifyQuietly({
    travelerId,
    tripId,
    notificationType: "Trip Status",
    title: `${name} is being planned`,
    message: "Your trip was created. Add itinerary items and a budget to finish planning it.",
  });

  return getDetail(travelerId, tripId);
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

async function update(travelerId, tripId, patch) {
  const fields = Object.keys(patch).filter((key) => COLUMN_MAP[key]);
  if (fields.length === 0) {
    throw new AppError(400, "No editable fields provided");
  }

  const setClause = fields.map((key) => `${COLUMN_MAP[key]} = ?`).join(", ");
  const values = fields.map((key) => patch[key]);

  const [result] = await pool.execute(
    `UPDATE Trip SET ${setClause} WHERE trip_owner = ? AND trip_id = ?`,
    [...values, travelerId, tripId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Trip not found");
  }
  return getById(travelerId, tripId);
}

// FR 21.2-21.4: move a trip through planning -> upcoming -> in progress -> completed
async function updateStatus(travelerId, tripId, statusId) {
  const [statusRows] = await pool.execute(
    `SELECT trip_status_id FROM TripStatus WHERE trip_status_id = ?`,
    [statusId]
  );
  if (statusRows.length === 0) {
    throw new AppError(400, "Invalid statusId");
  }

  const [result] = await pool.execute(
    `UPDATE Trip SET trip_status_id = ? WHERE trip_owner = ? AND trip_id = ?`,
    [statusId, travelerId, tripId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Trip not found");
  }

  const trip = await getById(travelerId, tripId);
  await notificationService.notifyQuietly({
    travelerId,
    tripId,
    notificationType: "Trip Status",
    title: `${trip.name} is now ${trip.status}`,
    message: `The status of your trip changed to ${trip.status}.`,
  });

  return trip;
}

// FK cascades clean up TripDestination, ItineraryItem, Budget, etc.
async function remove(travelerId, tripId) {
  const [result] = await pool.execute(
    `DELETE FROM Trip WHERE trip_owner = ? AND trip_id = ?`,
    [travelerId, tripId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Trip not found");
  }
}

module.exports = {
  getById,
  getDetail,
  assertOwned,
  create,
  listForTraveler,
  update,
  updateStatus,
  remove,
};
