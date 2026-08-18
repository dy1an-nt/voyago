const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");

const SELECT_FIELDS = `packing_item_id AS packingItemId, trip_id AS tripId,
       name, category, is_packed AS isPacked,
       created_at AS createdAt, updated_at AS updatedAt`;

const COLUMN_MAP = {
  name: "name",
  category: "category",
  isPacked: "is_packed",
};

function normalize(row) {
  return row ? { ...row, isPacked: Boolean(row.isPacked) } : null;
}

async function getById(tripId, packingItemId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM PackingItem
     WHERE trip_id = ? AND packing_item_id = ?`,
    [tripId, packingItemId]
  );
  return normalize(rows[0]);
}

async function listForTrip(tripId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM PackingItem
     WHERE trip_id = ?
     ORDER BY category ASC, is_packed ASC, name ASC, packing_item_id ASC`,
    [tripId]
  );
  return rows.map(normalize);
}

async function create(tripId, item, dbPool = pool) {
  try {
    const [result] = await dbPool.execute(
      `INSERT INTO PackingItem (trip_id, name, category, is_packed)
       VALUES (?, ?, ?, ?)`,
      [tripId, item.name, item.category, item.isPacked ? 1 : 0]
    );
    return getById(tripId, result.insertId, dbPool);
  } catch (err) {
    throw mapDbError(err);
  }
}

async function update(tripId, packingItemId, patch, dbPool = pool) {
  const fields = Object.keys(patch).filter((key) => COLUMN_MAP[key]);
  if (fields.length === 0) {
    throw new AppError(400, "No editable fields provided");
  }

  const existing = await getById(tripId, packingItemId, dbPool);
  if (!existing) {
    throw new AppError(404, "Packing item not found");
  }

  const setClause = fields.map((key) => `${COLUMN_MAP[key]} = ?`).join(", ");
  const values = fields.map((key) => (key === "isPacked" ? (patch[key] ? 1 : 0) : patch[key]));
  await dbPool.execute(
    `UPDATE PackingItem SET ${setClause} WHERE trip_id = ? AND packing_item_id = ?`,
    [...values, tripId, packingItemId]
  );
  return getById(tripId, packingItemId, dbPool);
}

async function remove(tripId, packingItemId, dbPool = pool) {
  const [result] = await dbPool.execute(
    `DELETE FROM PackingItem WHERE trip_id = ? AND packing_item_id = ?`,
    [tripId, packingItemId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Packing item not found");
  }
}

module.exports = { getById, listForTrip, create, update, remove };
