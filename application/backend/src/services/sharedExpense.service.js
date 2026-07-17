const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");
const expenseService = require("./expense.service");
const groupService = require("./group.service");

const SELECT_FIELDS = `se.shared_expense_id AS sharedExpenseId, se.expense_id AS expenseId,
       se.group_traveler_id AS groupTravelerId, se.share_amount AS shareAmount,
       se.currency_code AS currencyCode, se.is_paid AS isPaid,
       gt.traveler_id AS travelerId, t.display_name AS name, t.username`;

async function getById(expenseId, sharedExpenseId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM SharedExpense se
     JOIN GroupTraveler gt ON gt.group_traveler_id = se.group_traveler_id
     JOIN Traveler t ON t.traveler_id = gt.traveler_id
     WHERE se.expense_id = ? AND se.shared_expense_id = ?`,
    [expenseId, sharedExpenseId]
  );
  return rows[0] || null;
}

async function listForExpense(tripId, expenseId) {
  const expense = await expenseService.getById(tripId, expenseId);
  if (!expense) {
    throw new AppError(404, "Expense not found");
  }

  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     FROM SharedExpense se
     JOIN GroupTraveler gt ON gt.group_traveler_id = se.group_traveler_id
     JOIN Traveler t ON t.traveler_id = gt.traveler_id
     WHERE se.expense_id = ?
     ORDER BY se.shared_expense_id ASC`,
    [expenseId]
  );
  return rows;
}

async function getSharedTotal(expenseId) {
  const [rows] = await pool.execute(
    `SELECT COALESCE(SUM(share_amount), 0) AS total FROM SharedExpense WHERE expense_id = ?`,
    [expenseId]
  );
  return Number(rows[0].total);
}

// SharedExpense.group_traveler_id only has a bare FK to GroupTraveler, so
// nothing at the DB layer stops a member of a different trip's group being
// attached here — this closes that gap at the app layer.
async function assertGroupTravelerBelongsToTrip(tripId, groupTravelerId) {
  const group = await groupService.assertExists(tripId);
  const [rows] = await pool.execute(
    `SELECT group_traveler_id FROM GroupTraveler WHERE group_trip_id = ? AND group_traveler_id = ?`,
    [group.groupTripId, groupTravelerId]
  );
  if (rows.length === 0) {
    throw new AppError(400, "groupTravelerId is not a member of this trip's group");
  }
}

function assertShareCeiling(expense, total, amount) {
  if (total + amount > Number(expense.amount)) {
    throw new AppError(
      400,
      `This share would exceed the expense's amount (remaining unsplit: ${Number(expense.amount) - total})`
    );
  }
}

async function create(tripId, expenseId, { groupTravelerId, shareAmount, currencyCode, isPaid }) {
  const expense = await expenseService.getById(tripId, expenseId);
  if (!expense) {
    throw new AppError(404, "Expense not found");
  }
  if (currencyCode !== expense.currencyCode) {
    throw new AppError(400, `currencyCode must match the expense's currency (${expense.currencyCode})`);
  }
  await assertGroupTravelerBelongsToTrip(tripId, groupTravelerId);

  const total = await getSharedTotal(expenseId);
  assertShareCeiling(expense, total, shareAmount);

  try {
    const [result] = await pool.execute(
      `INSERT INTO SharedExpense (expense_id, group_traveler_id, share_amount, currency_code, is_paid)
       VALUES (?, ?, ?, ?, ?)`,
      [expenseId, groupTravelerId, shareAmount, currencyCode, isPaid ? 1 : 0]
    );
    return getById(expenseId, result.insertId);
  } catch (err) {
    if (err && err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "This traveler already has a share of this expense");
    }
    throw mapDbError(err);
  }
}

async function update(tripId, expenseId, sharedExpenseId, patch) {
  const expense = await expenseService.getById(tripId, expenseId);
  if (!expense) {
    throw new AppError(404, "Expense not found");
  }
  const existing = await getById(expenseId, sharedExpenseId);
  if (!existing) {
    throw new AppError(404, "Share not found for this expense");
  }

  const nextCurrency = patch.currencyCode !== undefined ? patch.currencyCode : existing.currencyCode;
  if (nextCurrency !== expense.currencyCode) {
    throw new AppError(400, `currencyCode must match the expense's currency (${expense.currencyCode})`);
  }

  if (patch.shareAmount !== undefined) {
    const [rows] = await pool.execute(
      `SELECT COALESCE(SUM(share_amount), 0) AS total FROM SharedExpense
       WHERE expense_id = ? AND shared_expense_id <> ?`,
      [expenseId, sharedExpenseId]
    );
    assertShareCeiling(expense, Number(rows[0].total), patch.shareAmount);
  }

  const fields = [];
  const values = [];
  if (patch.shareAmount !== undefined) {
    fields.push("share_amount = ?");
    values.push(patch.shareAmount);
  }
  if (patch.currencyCode !== undefined) {
    fields.push("currency_code = ?");
    values.push(patch.currencyCode);
  }
  if (patch.isPaid !== undefined) {
    fields.push("is_paid = ?");
    values.push(patch.isPaid ? 1 : 0);
  }
  if (fields.length === 0) {
    throw new AppError(400, "No editable fields provided");
  }

  try {
    await pool.execute(
      `UPDATE SharedExpense SET ${fields.join(", ")} WHERE shared_expense_id = ? AND expense_id = ?`,
      [...values, sharedExpenseId, expenseId]
    );
  } catch (err) {
    throw mapDbError(err);
  }
  return getById(expenseId, sharedExpenseId);
}

async function remove(tripId, expenseId, sharedExpenseId) {
  const expense = await expenseService.getById(tripId, expenseId);
  if (!expense) {
    throw new AppError(404, "Expense not found");
  }
  const [result] = await pool.execute(
    `DELETE FROM SharedExpense WHERE shared_expense_id = ? AND expense_id = ?`,
    [sharedExpenseId, expenseId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Share not found for this expense");
  }
}

module.exports = { getById, listForExpense, create, update, remove };
