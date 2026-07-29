const pool = require("../db/pool");
const AppError = require("../utils/AppError");

// Must match the Notification.notification_type ENUM in schema.sql
const NOTIFICATION_TYPES = [
  "Advisory Change",
  "Health Reminder",
  "Trip Status",
  "Activity Warning",
  "General",
];

const SELECT_COLUMNS = `n.notification_id AS notificationId,
       n.traveler_id  AS travelerId,
       n.trip_id      AS tripId,
       t.name         AS tripName,
       n.notification_type AS notificationType,
       n.title,
       n.message,
       n.is_read      AS isRead,
       n.issued_at    AS issuedAt,
       n.read_at      AS readAt`;

function normalize(row) {
  return { ...row, isRead: Boolean(row.isRead) };
}

async function listForTraveler(travelerId, { type = null, unreadOnly = false } = {}) {
  const filters = ["n.traveler_id = ?"];
  const params = [travelerId];

  if (type) {
    filters.push("n.notification_type = ?");
    params.push(type);
  }
  if (unreadOnly) {
    filters.push("n.is_read = 0");
  }

  const [rows] = await pool.execute(
    `SELECT ${SELECT_COLUMNS}
     FROM Notification n
     LEFT JOIN Trip t ON t.trip_id = n.trip_id
     WHERE ${filters.join(" AND ")}
     ORDER BY n.issued_at DESC, n.notification_id DESC`,
    params
  );
  return rows.map(normalize);
}

async function create({ travelerId, tripId = null, notificationType = "General", title, message }) {
  if (!NOTIFICATION_TYPES.includes(notificationType)) {
    throw new AppError(400, `notificationType must be one of: ${NOTIFICATION_TYPES.join(", ")}`);
  }
  const [result] = await pool.execute(
    `INSERT INTO Notification (traveler_id, trip_id, notification_type, title, message)
     VALUES (?, ?, ?, ?, ?)`,
    [travelerId, tripId, notificationType, title, message]
  );
  return getForTraveler(travelerId, result.insertId);
}

// Notifications are a side effect of trip actions, never the point of them —
// a failed insert must not roll back the trip the caller actually asked for.
async function notifyQuietly(payload) {
  try {
    await create(payload);
  } catch (err) {
    console.error("Failed to record notification:", err.message);
  }
}

async function countUnread(travelerId) {
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS unreadCount
     FROM Notification
     WHERE traveler_id = ? AND is_read = 0`,
    [travelerId]
  );
  return Number(rows[0]?.unreadCount ?? 0);
}

async function getForTraveler(travelerId, notificationId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_COLUMNS}
     FROM Notification n
     LEFT JOIN Trip t ON t.trip_id = n.trip_id
     WHERE n.traveler_id = ? AND n.notification_id = ?`,
    [travelerId, notificationId]
  );
  if (rows.length === 0) {
    throw new AppError(404, "Notification not found");
  }
  return normalize(rows[0]);
}

// Idempotent: re-marking an already-read notification leaves its read_at alone.
// A missing row updates nothing, so getForTraveler is what raises the 404.
async function markRead(travelerId, notificationId, isRead) {
  await pool.execute(
    isRead
      ? `UPDATE Notification
         SET is_read = 1, read_at = NOW()
         WHERE traveler_id = ? AND notification_id = ? AND is_read = 0`
      : `UPDATE Notification
         SET is_read = 0, read_at = NULL
         WHERE traveler_id = ? AND notification_id = ? AND is_read = 1`,
    [travelerId, notificationId]
  );
  return getForTraveler(travelerId, notificationId);
}

async function markAllRead(travelerId) {
  const [result] = await pool.execute(
    `UPDATE Notification
     SET is_read = 1, read_at = NOW()
     WHERE traveler_id = ? AND is_read = 0`,
    [travelerId]
  );
  return { updated: result.affectedRows };
}

async function remove(travelerId, notificationId) {
  const [result] = await pool.execute(
    `DELETE FROM Notification WHERE traveler_id = ? AND notification_id = ?`,
    [travelerId, notificationId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Notification not found");
  }
}

module.exports = {
  NOTIFICATION_TYPES,
  create,
  notifyQuietly,
  listForTraveler,
  countUnread,
  getForTraveler,
  markRead,
  markAllRead,
  remove,
};
