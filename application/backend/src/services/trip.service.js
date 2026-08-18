const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");
const itineraryService = require("./itinerary.service");
const tripDestinationService = require("./tripDestination.service");
const notificationService = require("./notification.service");
const destinationService = require("./destination.service");
const groupService = require("./group.service");

const PLANNING_STATUS_ID = 1;
const UPCOMING_STATUS_ID = 2;
const IN_PROGRESS_STATUS_ID = 3;
const COMPLETED_STATUS_ID = 4;
const TRIP_STATUS_BY_ID = {
  [PLANNING_STATUS_ID]: "Planning",
  [UPCOMING_STATUS_ID]: "Upcoming",
  [IN_PROGRESS_STATUS_ID]: "In Progress",
  [COMPLETED_STATUS_ID]: "Completed",
};
const NOTABLE_ADVISORY_LEVEL = 2;
// Matches Notification.title/message VARCHAR(150)/VARCHAR(1000) in schema.sql.
const TITLE_MAX = 150;
const MESSAGE_MAX = 1000;

function truncate(value, max) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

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
  return rows[0] ? reconcileLifecycleStatus(travelerId, rows[0]) : null;
}

function dateOnly(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  const match = String(value ?? "").match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

// Dates force the active and completed states. Before departure, Planning and
// Upcoming remain the traveler-driven distinction described by the lifecycle
// requirements. Rescheduling an advanced trip into the future makes it
// Upcoming instead of silently returning it to the initial Planning state.
function deriveLifecycleStatus(trip, now = new Date()) {
  const today = dateOnly(now);
  const startDate = dateOnly(trip.startDate);
  const endDate = dateOnly(trip.endDate);
  const currentStatusId = Number(trip.statusId);

  if (!today || !startDate || !endDate) {
    const statusId = TRIP_STATUS_BY_ID[currentStatusId] ? currentStatusId : PLANNING_STATUS_ID;
    return { statusId, status: TRIP_STATUS_BY_ID[statusId] };
  }
  if (today > endDate) {
    return { statusId: COMPLETED_STATUS_ID, status: TRIP_STATUS_BY_ID[COMPLETED_STATUS_ID] };
  }
  if (today >= startDate) {
    return { statusId: IN_PROGRESS_STATUS_ID, status: TRIP_STATUS_BY_ID[IN_PROGRESS_STATUS_ID] };
  }
  if (currentStatusId === PLANNING_STATUS_ID || currentStatusId === UPCOMING_STATUS_ID) {
    return { statusId: currentStatusId, status: TRIP_STATUS_BY_ID[currentStatusId] };
  }
  return { statusId: UPCOMING_STATUS_ID, status: TRIP_STATUS_BY_ID[UPCOMING_STATUS_ID] };
}

async function reconcileLifecycleStatus(travelerId, trip, deps = {}) {
  const dbPool = deps.dbPool || pool;
  const notify = deps.notifyQuietly || notificationService.notifyQuietly;
  const lifecycle = deriveLifecycleStatus(trip, deps.now || new Date());
  const currentStatusId = Number(trip.statusId);

  if (lifecycle.statusId === currentStatusId) {
    return { ...trip, ...lifecycle };
  }

  const [result] = await dbPool.execute(
    `UPDATE Trip
     SET trip_status_id = ?
     WHERE trip_owner = ? AND trip_id = ? AND trip_status_id = ?`,
    [lifecycle.statusId, travelerId, trip.tripId, currentStatusId]
  );

  // The conditional update makes concurrent reads idempotent: exactly one
  // request records and announces the transition.
  if (result.affectedRows > 0) {
    await notify({
      travelerId,
      tripId: trip.tripId,
      notificationType: "Trip Status",
      title: `${trip.name} is now ${lifecycle.status}`,
      message: `The status of your trip changed to ${lifecycle.status}.`,
    });
  }

  return { ...trip, ...lifecycle };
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

// One notification per type (not one per advisory/requirement) so creating a
// trip for a destination with, say, five health requirements doesn't flood
// the traveler's inbox - the itinerary/destination pages already show the
// full list, this is just a heads-up that there's something to check.
//
// Same "never the point of the action" rule as notifyQuietly: a lookup
// failure here must not fail the trip creation that's actually being
// requested, so the whole thing is best-effort.
async function notifyDestinationReadiness(travelerId, tripId, destinationId, deps = {}) {
  const dbPool = deps.dbPool || pool;
  const getSafetyAdvisories = deps.getSafetyAdvisories || destinationService.getSafetyAdvisories;
  const getHealthRequirements = deps.getHealthRequirements || destinationService.getHealthRequirements;
  const notify = deps.notifyQuietly || notificationService.notifyQuietly;

  try {
    const [destRows] = await dbPool.execute(
      `SELECT d.city, d.country_id AS countryId FROM Destination d WHERE d.destination_id = ?`,
      [destinationId]
    );
    const destination = destRows[0];
    if (!destination) return;

    const [advisories, healthRequirements] = await Promise.all([
      getSafetyAdvisories(destination.countryId, dbPool),
      getHealthRequirements(destination.countryId, dbPool),
    ]);

    const notableAdvisory = advisories.find((advisory) => advisory.advisoryLevel >= NOTABLE_ADVISORY_LEVEL);
    if (notableAdvisory) {
      await notify({
        travelerId,
        tripId,
        notificationType: "Advisory Change",
        title: truncate(`Travel advisory for ${destination.city}`, TITLE_MAX),
        message: truncate(`${notableAdvisory.advisoryTitle}: ${notableAdvisory.description}`, MESSAGE_MAX),
      });
    }

    const requiredHealthItems = healthRequirements.filter((requirement) => requirement.isRequired);
    if (requiredHealthItems.length > 0) {
      const names = requiredHealthItems.map((requirement) => requirement.requirementName).join(", ");
      await notify({
        travelerId,
        tripId,
        notificationType: "Health Reminder",
        title: truncate(`Health requirements for ${destination.city}`, TITLE_MAX),
        message: truncate(
          `${destination.city} requires: ${names}. Review these before your trip.`,
          MESSAGE_MAX
        ),
      });
    }
  } catch (err) {
    console.error("Failed to send destination readiness notifications:", err.message);
  }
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
  await notifyDestinationReadiness(travelerId, tripId, destinationId);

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
  return Promise.all(rows.map((trip) => reconcileLifecycleStatus(travelerId, trip)));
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
async function updateStatus(travelerId, tripId, statusId, deps = {}) {
  const dbPool = deps.dbPool || pool;
  const getTrip = deps.getById || getById;
  const notify = deps.notifyQuietly || notificationService.notifyQuietly;
  const assertGroupConsensus = deps.assertGroupConsensus || groupService.assertConsensus;
  const now = deps.now || new Date();
  const [statusRows] = await dbPool.execute(
    `SELECT trip_status_id, status FROM TripStatus WHERE trip_status_id = ?`,
    [statusId]
  );
  if (statusRows.length === 0) {
    throw new AppError(400, "Invalid statusId");
  }

  // First reconcile any date-driven transition already due. A manual request
  // may choose Planning or Upcoming before departure, but it cannot force a
  // current or finished trip backward (or a future trip prematurely forward).
  const currentTrip = await getTrip(travelerId, tripId);
  if (!currentTrip) {
    throw new AppError(404, "Trip not found");
  }
  if (statusId === UPCOMING_STATUS_ID && Number(currentTrip.statusId) !== UPCOMING_STATUS_ID) {
    await assertGroupConsensus(tripId, dbPool);
  }
  const requestedTrip = statusId <= UPCOMING_STATUS_ID
    ? { ...currentTrip, statusId, status: statusRows[0].status }
    : currentTrip;
  const lifecycle = deriveLifecycleStatus(requestedTrip, now);
  if (lifecycle.statusId === Number(currentTrip.statusId)) {
    return { ...currentTrip, ...lifecycle };
  }

  const [result] = await dbPool.execute(
    `UPDATE Trip SET trip_status_id = ? WHERE trip_owner = ? AND trip_id = ?`,
    [lifecycle.statusId, travelerId, tripId]
  );
  if (result.affectedRows === 0) {
    return getTrip(travelerId, tripId);
  }

  const trip = { ...currentTrip, ...lifecycle };
  await notify({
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
  notifyDestinationReadiness,
  deriveLifecycleStatus,
  reconcileLifecycleStatus,
};
