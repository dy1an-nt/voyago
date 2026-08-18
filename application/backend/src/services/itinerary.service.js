const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");

const SELECT_FIELDS = `ii.itinerary_item_id AS itineraryItemId, ii.trip_id AS tripId,
       ii.destination_id AS destinationId, ii.poi_id AS poiId,
       ii.name, ii.item_type AS itemType, ii.description,
       ii.start_datetime AS startDatetime, ii.end_datetime AS endDatetime,
       ii.day_number AS dayNumber, ii.location_name AS locationName, ii.address,
       ii.travel_time_minutes AS travelTimeMinutes, ii.flight_details AS flightDetails,
       ii.created_at AS createdAt, ii.updated_at AS updatedAt`;

// camelCase field -> column, shared by insert and patch
const COLUMN_MAP = {
  name: "name",
  itemType: "item_type",
  description: "description",
  startDatetime: "start_datetime",
  endDatetime: "end_datetime",
  dayNumber: "day_number",
  locationName: "location_name",
  address: "address",
  travelTimeMinutes: "travel_time_minutes",
  flightDetails: "flight_details",
  destinationId: "destination_id",
  poiId: "poi_id",
};

const TRANSPORT_SPEED_KMH = {
  Walking: 4.8,
  Car: 45,
  Plane: 700,
};

function distanceKm(from, to) {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function estimateTravelTimeMinutes(from, to, mode) {
  const travelMinutes = Math.ceil(distanceKm(from, to) / TRANSPORT_SPEED_KMH[mode] * 60);
  return mode === "Plane" ? travelMinutes + 120 : Math.max(1, travelMinutes);
}

async function getById(tripId, itemId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM ItineraryItem ii
     WHERE ii.trip_id = ? AND ii.itinerary_item_id = ?`,
    [tripId, itemId]
  );
  return rows[0] || null;
}

// Itinerary ordering: scheduled items first, sorted by day_number then
// start_datetime; items missing either field sort after the ones that have it,
// with insertion order (id) as the final tiebreak.
async function listForTrip(tripId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM ItineraryItem ii
     WHERE ii.trip_id = ?
     ORDER BY (ii.day_number IS NULL), ii.day_number ASC,
              (ii.start_datetime IS NULL), ii.start_datetime ASC,
              ii.itinerary_item_id ASC`,
    [tripId]
  );
  return rows;
}

async function assertPoiForTrip(tripId, item, dbPool = pool) {
  if (item.poiId == null) return item;
  const [rows] = await dbPool.execute(
    `SELECT p.destination_id AS destinationId
     FROM PointOfInterest p
     JOIN TripDestination td ON td.destination_id = p.destination_id
     WHERE p.poi_id = ? AND td.trip_id = ?
     LIMIT 1`,
    [item.poiId, tripId]
  );
  const poi = rows[0];
  if (!poi) throw new AppError(400, "poiId must belong to a destination on this trip");
  if (item.destinationId != null && Number(item.destinationId) !== Number(poi.destinationId)) {
    throw new AppError(400, "poiId does not belong to destinationId");
  }
  return { ...item, destinationId: poi.destinationId };
}

async function resetGroupApprovals(tripId, dbPool = pool) {
  await dbPool.execute(
    `UPDATE GroupTraveler gt
     JOIN GroupTrip g ON g.group_trip_id = gt.group_trip_id
     SET gt.itinerary_approved_at = NULL
     WHERE g.trip_id = ? AND gt.itinerary_approved_at IS NOT NULL`,
    [tripId]
  );
}

async function getItemWithCoordinates(tripId, itemId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT ii.itinerary_item_id AS itineraryItemId, ii.name, ii.day_number AS dayNumber,
            ii.destination_id AS destinationId, ii.end_datetime AS endDatetime,
            COALESCE(p.latitude, d.latitude) AS latitude,
            COALESCE(p.longitude, d.longitude) AS longitude
     FROM ItineraryItem ii
     LEFT JOIN PointOfInterest p ON p.poi_id = ii.poi_id
     LEFT JOIN Destination d ON d.destination_id = ii.destination_id
     WHERE ii.trip_id = ? AND ii.itinerary_item_id = ?`,
    [tripId, itemId]
  );
  const item = rows[0];
  if (!item) throw new AppError(404, "Itinerary item not found");
  if (item.latitude == null || item.longitude == null) {
    throw new AppError(409, "Both itinerary items need coordinates to estimate travel time");
  }
  return { ...item, latitude: Number(item.latitude), longitude: Number(item.longitude) };
}

function addMinutes(value, minutes) {
  if (!value) return null;
  const date = value instanceof Date ? new Date(value) : new Date(String(value).replace(" ", "T") + "Z");
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCMinutes(date.getUTCMinutes() + minutes);
  return date.toISOString().slice(0, 19).replace("T", " ");
}

async function createTravelSegment(tripId, fromItemId, toItemId, mode, deps = {}) {
  const dbPool = deps.dbPool || pool;
  const insert = deps.insert || insertItem;
  const from = await getItemWithCoordinates(tripId, fromItemId, dbPool);
  const to = await getItemWithCoordinates(tripId, toItemId, dbPool);
  if (from.itineraryItemId === to.itineraryItemId) {
    throw new AppError(400, "fromItemId and toItemId must be different");
  }
  if (from.dayNumber != null && to.dayNumber != null && Number(from.dayNumber) !== Number(to.dayNumber)) {
    throw new AppError(400, "Travel segments must connect items on the same day");
  }

  const travelTimeMinutes = estimateTravelTimeMinutes(from, to, mode);
  const startDatetime = from.endDatetime || null;
  const item = {
    destinationId: to.destinationId,
    poiId: null,
    name: mode,
    itemType: "Transportation",
    description: `Travel from ${from.name} to ${to.name}`,
    startDatetime,
    endDatetime: addMinutes(startDatetime, travelTimeMinutes),
    dayNumber: to.dayNumber || from.dayNumber || null,
    locationName: `${from.name} to ${to.name}`.slice(0, 100),
    address: null,
    travelTimeMinutes,
    flightDetails: null,
  };
  const itemId = await insert(null, tripId, item);
  return deps.getById ? deps.getById(tripId, itemId) : getById(tripId, itemId);
}

// Accepts an optional connection so trip creation can insert items inside
// its transaction; falls back to the pool for standalone inserts.
async function insertItem(conn, tripId, item) {
  const validatedItem = await assertPoiForTrip(tripId, item, conn ?? pool);
  const [result] = await (conn ?? pool).execute(
    `INSERT INTO ItineraryItem
       (trip_id, destination_id, poi_id, name, item_type, description,
        start_datetime, end_datetime, day_number, location_name, address,
        travel_time_minutes, flight_details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tripId,
      validatedItem.destinationId,
      validatedItem.poiId,
      validatedItem.name,
      validatedItem.itemType,
      validatedItem.description,
      validatedItem.startDatetime,
      validatedItem.endDatetime,
      validatedItem.dayNumber,
      validatedItem.locationName,
      validatedItem.address,
      validatedItem.travelTimeMinutes,
      validatedItem.flightDetails,
    ]
  );
  await resetGroupApprovals(tripId, conn ?? pool);
  return result.insertId;
}

async function create(tripId, item) {
  try {
    const itemId = await insertItem(null, tripId, item);
    return getById(tripId, itemId);
  } catch (err) {
    throw mapDbError(err);
  }
}

async function createMany(tripId, items) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const ids = [];
    for (const item of items) ids.push(await insertItem(conn, tripId, item));
    await conn.commit();
    const created = [];
    for (const id of ids) created.push(await getById(tripId, id));
    return created;
  } catch (err) {
    await conn.rollback();
    throw mapDbError(err);
  } finally { conn.release(); }
}

async function update(tripId, itemId, patch) {
  if (patch.poiId !== undefined || patch.destinationId !== undefined) {
    const current = await getById(tripId, itemId);
    if (!current) throw new AppError(404, "Itinerary item not found");
    const validated = await assertPoiForTrip(tripId, { ...current, ...patch });
    patch = { ...patch, destinationId: validated.destinationId };
  }
  const fields = Object.keys(patch).filter((key) => COLUMN_MAP[key]);
  if (fields.length === 0) {
    throw new AppError(400, "No editable fields provided");
  }

  const setClause = fields.map((key) => `${COLUMN_MAP[key]} = ?`).join(", ");
  const values = fields.map((key) => patch[key]);

  try {
    const [result] = await pool.execute(
      `UPDATE ItineraryItem SET ${setClause}
       WHERE trip_id = ? AND itinerary_item_id = ?`,
      [...values, tripId, itemId]
    );
    if (result.affectedRows === 0) {
      throw new AppError(404, "Itinerary item not found");
    }
    await resetGroupApprovals(tripId);
    return getById(tripId, itemId);
  } catch (err) {
    throw mapDbError(err);
  }
}

async function remove(tripId, itemId) {
  const [result] = await pool.execute(
    `DELETE FROM ItineraryItem WHERE trip_id = ? AND itinerary_item_id = ?`,
    [tripId, itemId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Itinerary item not found");
  }
  await resetGroupApprovals(tripId);
}

module.exports = {
  TRANSPORT_SPEED_KMH,
  distanceKm,
  estimateTravelTimeMinutes,
  getById,
  listForTrip,
  assertPoiForTrip,
  resetGroupApprovals,
  getItemWithCoordinates,
  createTravelSegment,
  insertItem,
  create,
  createMany,
  update,
  remove,
};
