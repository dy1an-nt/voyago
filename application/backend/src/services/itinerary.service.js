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
}

module.exports = { getById, listForTrip, assertPoiForTrip, insertItem, create, createMany, update, remove };
