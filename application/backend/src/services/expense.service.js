const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");
const budgetService = require("./budget.service");

const SELECT_FIELDS = `e.expense_id AS expenseId, e.budget_id AS budgetId,
       e.itinerary_item_id AS itineraryItemId, e.paid_by_traveler_id AS paidByTravelerId,
       e.description, e.amount, e.currency_code AS currencyCode,
       e.exchange_rate_id AS exchangeRateId, e.expense_status AS expenseStatus,
       e.created_at AS createdAt, e.updated_at AS updatedAt`;

// camelCase field -> column, shared by insert and patch
const COLUMN_MAP = {
  description: "description",
  amount: "amount",
  currencyCode: "currency_code",
  itineraryItemId: "itinerary_item_id",
  paidByTravelerId: "paid_by_traveler_id",
  expenseStatus: "expense_status",
};

async function getById(tripId, expenseId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM Expense e
     JOIN Budget b ON b.budget_id = e.budget_id
     WHERE b.trip_id = ? AND e.expense_id = ?`,
    [tripId, expenseId]
  );
  return rows[0] || null;
}

async function listForTrip(tripId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM Expense e
     JOIN Budget b ON b.budget_id = e.budget_id
     WHERE b.trip_id = ?
     ORDER BY e.created_at DESC`,
    [tripId]
  );
  return rows;
}

// Expense.itinerary_item_id only has a bare FK to ItineraryItem (no trip_id on
// Expense itself), so nothing at the DB layer stops an itinerary item from a
// different trip being attached here — this closes that gap at the app layer.
async function assertItineraryItemBelongsToTrip(tripId, itineraryItemId) {
  const [rows] = await pool.execute(
    `SELECT itinerary_item_id FROM ItineraryItem WHERE trip_id = ? AND itinerary_item_id = ?`,
    [tripId, itineraryItemId]
  );
  if (rows.length === 0) {
    throw new AppError(400, "itineraryItemId does not belong to this trip");
  }
}

function assertCeiling(budget, spent, amount) {
  if (spent + amount > Number(budget.budgetCeiling)) {
    throw new AppError(
      400,
      `This expense would exceed the trip's budget ceiling (remaining: ${Number(budget.budgetCeiling) - spent})`
    );
  }
}

async function create(tripId, expense) {
  const budget = await budgetService.assertExists(tripId);

  if (expense.currencyCode !== budget.currencyCode) {
    throw new AppError(400, `currencyCode must match the trip's budget currency (${budget.currencyCode})`);
  }
  await assertItineraryItemBelongsToTrip(tripId, expense.itineraryItemId);

  if (expense.expenseStatus !== "Cancelled") {
    const spent = await budgetService.getSpent(budget.budgetId);
    assertCeiling(budget, spent, expense.amount);
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO Expense
         (budget_id, itinerary_item_id, paid_by_traveler_id, description, amount, currency_code, expense_status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        budget.budgetId,
        expense.itineraryItemId,
        expense.paidByTravelerId,
        expense.description,
        expense.amount,
        expense.currencyCode,
        expense.expenseStatus,
      ]
    );
    return getById(tripId, result.insertId);
  } catch (err) {
    throw mapDbError(err);
  }
}

async function update(tripId, expenseId, patch) {
  const existing = await getById(tripId, expenseId);
  if (!existing) {
    throw new AppError(404, "Expense not found");
  }

  const budget = await budgetService.assertExists(tripId);

  const nextCurrency = patch.currencyCode !== undefined ? patch.currencyCode : existing.currencyCode;
  if (nextCurrency !== budget.currencyCode) {
    throw new AppError(400, `currencyCode must match the trip's budget currency (${budget.currencyCode})`);
  }
  if (patch.itineraryItemId !== undefined) {
    await assertItineraryItemBelongsToTrip(tripId, patch.itineraryItemId);
  }

  const nextAmount = patch.amount !== undefined ? patch.amount : Number(existing.amount);
  const nextStatus = patch.expenseStatus !== undefined ? patch.expenseStatus : existing.expenseStatus;
  if (nextStatus !== "Cancelled") {
    const [rows] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) AS spent FROM Expense
       WHERE budget_id = ? AND expense_status <> 'Cancelled' AND expense_id <> ?`,
      [budget.budgetId, expenseId]
    );
    assertCeiling(budget, Number(rows[0].spent), nextAmount);
  }

  const fields = Object.keys(patch).filter((key) => COLUMN_MAP[key]);
  if (fields.length === 0) {
    throw new AppError(400, "No editable fields provided");
  }
  const setClause = fields.map((key) => `${COLUMN_MAP[key]} = ?`).join(", ");
  const values = fields.map((key) => patch[key]);

  try {
    await pool.execute(`UPDATE Expense SET ${setClause} WHERE expense_id = ? AND budget_id = ?`, [
      ...values,
      expenseId,
      budget.budgetId,
    ]);
  } catch (err) {
    throw mapDbError(err);
  }
  return getById(tripId, expenseId);
}

async function remove(tripId, expenseId) {
  const budget = await budgetService.assertExists(tripId);
  const [result] = await pool.execute(`DELETE FROM Expense WHERE expense_id = ? AND budget_id = ?`, [
    expenseId,
    budget.budgetId,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError(404, "Expense not found");
  }
}

module.exports = { getById, listForTrip, create, update, remove };
