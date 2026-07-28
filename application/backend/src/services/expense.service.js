const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");
const budgetService = require("./budget.service");
const currencyService = require("./currency.service");

// convertedAmount/budgetCurrencyCode are always present: equal to amount/currencyCode
// when the expense already shares the budget's currency (exchangeRateId is NULL),
// converted via the stored rate otherwise.
const SELECT_FIELDS = `e.expense_id AS expenseId, e.budget_id AS budgetId,
       e.itinerary_item_id AS itineraryItemId, e.paid_by_traveler_id AS paidByTravelerId,
       e.description, e.amount, e.currency_code AS currencyCode,
       e.exchange_rate_id AS exchangeRateId, e.expense_status AS expenseStatus,
       e.created_at AS createdAt, e.updated_at AS updatedAt,
       b.currency_code AS budgetCurrencyCode,
       CASE WHEN e.exchange_rate_id IS NULL THEN e.amount ELSE e.amount * er.rate_value END AS convertedAmount`;

const SELECT_JOINS = `FROM Expense e
     JOIN Budget b ON b.budget_id = e.budget_id
     LEFT JOIN ExchangeRate er ON er.exchange_rate_id = e.exchange_rate_id`;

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
     ${SELECT_JOINS}
     WHERE b.trip_id = ? AND e.expense_id = ?`,
    [tripId, expenseId]
  );
  return rows[0] || null;
}

async function listForTrip(tripId) {
  const [rows] = await pool.execute(
    `SELECT ${SELECT_FIELDS}
     ${SELECT_JOINS}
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

function assertCeiling(budget, spent, convertedAmount) {
  if (spent + convertedAmount > Number(budget.budgetCeiling)) {
    throw new AppError(
      400,
      `This expense would exceed the trip's budget ceiling (remaining: ${Number(budget.budgetCeiling) - spent})`
    );
  }
}

// Resolves the exchange_rate_id + rate to record for an expense in
// `currencyCode`, relative to the budget's own currency. Returns
// exchangeRateId: null and rate: 1 when they already match (no conversion
// needed, and nothing to store). Throws when a differing currency's rate
// can't be determined at all (no live provider, no prior cached rate) -
// unlike the read-only /currency/convert endpoint, a write that needs an
// accurate rate to record real money can't silently degrade to "unavailable".
async function resolveExchangeRate(currencyCode, budgetCurrencyCode) {
  if (currencyCode === budgetCurrencyCode) {
    return { exchangeRateId: null, rate: 1 };
  }
  const { exchangeRateId, rate, source } = await currencyService.getRateId(currencyCode, budgetCurrencyCode);
  if (source === "unavailable") {
    throw new AppError(
      502,
      `Could not determine an exchange rate for ${currencyCode} -> ${budgetCurrencyCode} right now. Try again shortly, or enter the amount in ${budgetCurrencyCode}.`
    );
  }
  return { exchangeRateId, rate };
}

async function create(tripId, expense) {
  const budget = await budgetService.assertExists(tripId);
  await assertItineraryItemBelongsToTrip(tripId, expense.itineraryItemId);

  const { exchangeRateId, rate } = await resolveExchangeRate(expense.currencyCode, budget.currencyCode);

  if (expense.expenseStatus !== "Cancelled") {
    const spent = await budgetService.getSpent(budget.budgetId);
    assertCeiling(budget, spent, expense.amount * rate);
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO Expense
         (budget_id, itinerary_item_id, paid_by_traveler_id, description, amount, currency_code, exchange_rate_id, expense_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        budget.budgetId,
        expense.itineraryItemId,
        expense.paidByTravelerId,
        expense.description,
        expense.amount,
        expense.currencyCode,
        exchangeRateId,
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

  if (patch.itineraryItemId !== undefined) {
    await assertItineraryItemBelongsToTrip(tripId, patch.itineraryItemId);
  }

  // The rate only needs re-resolving when the currency itself is changing;
  // otherwise reuse the rate already recorded on this expense (derived from
  // its stored amount/convertedAmount) so editing e.g. just the description
  // doesn't silently re-price the expense against today's rate.
  const nextCurrency = patch.currencyCode !== undefined ? patch.currencyCode : existing.currencyCode;
  let nextExchangeRateId = existing.exchangeRateId;
  let nextRate = existing.exchangeRateId === null ? 1 : Number(existing.convertedAmount) / Number(existing.amount);
  if (patch.currencyCode !== undefined && patch.currencyCode !== existing.currencyCode) {
    const resolved = await resolveExchangeRate(nextCurrency, budget.currencyCode);
    nextExchangeRateId = resolved.exchangeRateId;
    nextRate = resolved.rate;
  }

  const nextAmount = patch.amount !== undefined ? patch.amount : Number(existing.amount);
  const nextStatus = patch.expenseStatus !== undefined ? patch.expenseStatus : existing.expenseStatus;
  if (nextStatus !== "Cancelled") {
    const spent = await budgetService.getSpent(budget.budgetId, { excludeExpenseId: expenseId });
    assertCeiling(budget, spent, nextAmount * nextRate);
  }

  const fields = Object.keys(patch).filter((key) => COLUMN_MAP[key]);
  if (patch.currencyCode !== undefined && patch.currencyCode !== existing.currencyCode) {
    fields.push("exchangeRateId");
  }
  if (fields.length === 0) {
    throw new AppError(400, "No editable fields provided");
  }
  const setClause = fields
    .map((key) => `${key === "exchangeRateId" ? "exchange_rate_id" : COLUMN_MAP[key]} = ?`)
    .join(", ");
  const values = fields.map((key) => (key === "exchangeRateId" ? nextExchangeRateId : patch[key]));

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
