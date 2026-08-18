const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const notificationService = require("./notification.service");

const MESSAGE_MAX = 1000;

const SELECT_FIELDS = `hr.health_requirement_id AS healthRequirementId,
       hr.requirement_name AS requirementName, hr.description,
       hr.is_required AS isRequired, hr.source_url AS sourceUrl,
       hr.retrieved_at AS retrievedAt, c.name AS countryName,
       thr.traveler_health_requirement_id AS travelerHealthRequirementId,
       COALESCE(thr.is_completed, 0) AS isCompleted,
       thr.completed_at AS completedAt`;

function normalize(row) {
  return {
    ...row,
    isRequired: Boolean(row.isRequired),
    isCompleted: Boolean(row.isCompleted),
  };
}

async function queryForTrip(travelerId, tripId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM HealthRequirement hr
     JOIN Country c ON c.country_id = hr.country_id
     JOIN (
       SELECT DISTINCT d.country_id
       FROM TripDestination td
       JOIN Destination d ON d.destination_id = td.destination_id
       WHERE td.trip_id = ?
     ) trip_country ON trip_country.country_id = hr.country_id
     LEFT JOIN TravelerHealthRequirement thr
       ON thr.health_requirement_id = hr.health_requirement_id
      AND thr.traveler_id = ?
      AND thr.trip_id = ?
     ORDER BY hr.is_required DESC, c.name ASC, hr.requirement_name ASC`,
    [tripId, travelerId, tripId]
  );
  return rows.map(normalize);
}

function reminderTitle(tripName) {
  return `Outstanding health requirements for ${tripName || "your trip"}`;
}

async function hasReminder(dbPool, travelerId, tripId) {
  const [rows] = await dbPool.execute(
    `SELECT notification_id
     FROM Notification
     WHERE traveler_id = ? AND trip_id = ?
       AND notification_type = 'Health Reminder'
     LIMIT 1`,
    [travelerId, tripId]
  );
  return rows.length > 0;
}

async function ensureOutstandingReminder(travelerId, tripId, tripName, requirements, deps = {}) {
  const outstanding = requirements.filter((item) => item.isRequired && !item.isCompleted);
  if (outstanding.length === 0) return;

  const dbPool = deps.dbPool || pool;
  const title = reminderTitle(tripName);
  const reminderExists = deps.hasReminder || hasReminder;
  if (await reminderExists(dbPool, travelerId, tripId)) return;

  const names = outstanding.map((item) => item.requirementName).join(", ");
  const message = `Complete before departure: ${names}. Open the trip health checklist for official guidance.`;
  const notify = deps.notifyQuietly || notificationService.notifyQuietly;
  await notify({
    travelerId,
    tripId,
    notificationType: "Health Reminder",
    title,
    message: message.length > MESSAGE_MAX ? `${message.slice(0, MESSAGE_MAX - 1)}…` : message,
  });
}

async function listForTrip(travelerId, tripId, { tripName, ...deps } = {}) {
  const dbPool = deps.dbPool || pool;
  const results = await queryForTrip(travelerId, tripId, dbPool);
  await ensureOutstandingReminder(travelerId, tripId, tripName, results, { ...deps, dbPool });
  return {
    results,
    outstandingCount: results.filter((item) => item.isRequired && !item.isCompleted).length,
  };
}

async function setCompleted(travelerId, tripId, healthRequirementId, isCompleted, { tripName, ...deps } = {}) {
  const dbPool = deps.dbPool || pool;
  const before = await queryForTrip(travelerId, tripId, dbPool);
  if (!before.some((item) => item.healthRequirementId === healthRequirementId)) {
    throw new AppError(404, "Health requirement not found for this trip");
  }

  await dbPool.execute(
    `INSERT INTO TravelerHealthRequirement
       (traveler_id, trip_id, health_requirement_id, is_completed, completed_at)
     VALUES (?, ?, ?, ?, IF(?, NOW(), NULL))
     ON DUPLICATE KEY UPDATE
       is_completed = ?, completed_at = IF(?, NOW(), NULL)`,
    [
      travelerId,
      tripId,
      healthRequirementId,
      isCompleted ? 1 : 0,
      isCompleted ? 1 : 0,
      isCompleted ? 1 : 0,
      isCompleted ? 1 : 0,
    ]
  );

  const results = await queryForTrip(travelerId, tripId, dbPool);
  await ensureOutstandingReminder(travelerId, tripId, tripName, results, { ...deps, dbPool });
  return results.find((item) => item.healthRequirementId === healthRequirementId);
}

module.exports = {
  listForTrip,
  setCompleted,
  ensureOutstandingReminder,
};
