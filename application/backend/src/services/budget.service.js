const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");

const SELECT_FIELDS = `b.budget_id AS budgetId, b.trip_id AS tripId,
       b.budget_ceiling AS budgetCeiling, b.currency_code AS currencyCode,
       b.exchange_rate_id AS exchangeRateId, b.notes`;

async function getByTripId(tripId) {
  const [rows] = await pool.execute(`SELECT ${SELECT_FIELDS} FROM Budget b WHERE b.trip_id = ?`, [
    tripId,
  ]);
  return rows[0] || null;
}

async function assertExists(tripId) {
  const budget = await getByTripId(tripId);
  if (!budget) {
    throw new AppError(404, "Budget not found for this trip");
  }
  return budget;
}

// Sum of active (non-Cancelled) expense amounts against this budget, in the
// budget's own currency. An expense recorded in a different currency carries
// an exchange_rate_id set at write time (see expense.service.js), and gets
// converted here via that stored rate; expense_rate_id is NULL exactly when
// the expense already shares the budget's currency, so it's summed as-is.
async function getSpent(budgetId, { excludeExpenseId } = {}) {
  const params = [budgetId];
  let excludeClause = "";
  if (excludeExpenseId !== undefined) {
    excludeClause = " AND e.expense_id <> ?";
    params.push(excludeExpenseId);
  }

  const [rows] = await pool.execute(
    `SELECT COALESCE(SUM(
       CASE WHEN e.exchange_rate_id IS NULL THEN e.amount ELSE e.amount * er.rate_value END
     ), 0) AS spent
     FROM Expense e
     LEFT JOIN ExchangeRate er ON er.exchange_rate_id = e.exchange_rate_id
     WHERE e.budget_id = ? AND e.expense_status <> 'Cancelled'${excludeClause}`,
    params
  );
  return Number(rows[0].spent);
}

async function getDetail(tripId) {
  const budget = await assertExists(tripId);
  const spent = await getSpent(budget.budgetId);
  return { ...budget, spent, remaining: Number(budget.budgetCeiling) - spent };
}

async function create(tripId, { budgetCeiling, currencyCode, notes }) {
  try {
    await pool.execute(
      `INSERT INTO Budget (trip_id, budget_ceiling, currency_code, notes) VALUES (?, ?, ?, ?)`,
      [tripId, budgetCeiling, currencyCode, notes]
    );
  } catch (err) {
    if (err && err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "This trip already has a budget");
    }
    throw mapDbError(err);
  }
  return getDetail(tripId);
}

// Budget ceiling rule: the ceiling can't drop below what's already committed.
async function update(tripId, patch) {
  const budget = await assertExists(tripId);
  const fields = [];
  const values = [];

  if (patch.budgetCeiling !== undefined) {
    const spent = await getSpent(budget.budgetId);
    if (patch.budgetCeiling < spent) {
      throw new AppError(
        400,
        `budgetCeiling cannot be less than the amount already committed (${spent})`
      );
    }
    fields.push("budget_ceiling = ?");
    values.push(patch.budgetCeiling);
  }
  if (patch.currencyCode !== undefined) {
    fields.push("currency_code = ?");
    values.push(patch.currencyCode);
  }
  if (patch.notes !== undefined) {
    fields.push("notes = ?");
    values.push(patch.notes);
  }

  if (fields.length === 0) {
    throw new AppError(400, "No editable fields provided");
  }

  try {
    await pool.execute(`UPDATE Budget SET ${fields.join(", ")} WHERE trip_id = ?`, [
      ...values,
      tripId,
    ]);
  } catch (err) {
    throw mapDbError(err);
  }
  return getDetail(tripId);
}

async function remove(tripId) {
  await assertExists(tripId);
  await pool.execute(`DELETE FROM Budget WHERE trip_id = ?`, [tripId]);
}

module.exports = { getByTripId, assertExists, getSpent, getDetail, create, update, remove };
