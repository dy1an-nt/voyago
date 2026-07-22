const pool = require("../db/pool");
const { createExchangeRateAdapter } = require("../adapters/exchangeRate.adapter");
const AppError = require("../utils/AppError");

// one adapter instance per process, same reasoning as db/pool.js, its
// internal 24h rate cache should live for the life of the server, not get
// rebuilt on every request.
const exchangeRateAdapter = createExchangeRateAdapter();

async function listCurrencies() {
  const [rows] = await pool.execute(
    `SELECT currency_code AS code, name, symbol
     FROM Currency
     ORDER BY currency_code ASC`
  );
  return rows;
}

async function getCachedRate(fromCurrency, toCurrency) {
  const [rows] = await pool.execute(
    `SELECT rate_value AS rate, source_name AS sourceName, retrieved_at AS retrievedAt
     FROM ExchangeRate
     WHERE base_currency_code = ? AND target_currency_code = ?
     ORDER BY retrieved_at DESC
     LIMIT 1`,
    [fromCurrency, toCurrency]
  );
  return rows[0] ?? null;
}

async function persistRate(fromCurrency, toCurrency, rate, sourceName) {
  await pool.execute(
    `INSERT INTO ExchangeRate
       (base_currency_code, target_currency_code, rate_value, source_name, retrieved_at)
     VALUES (?, ?, ?, ?, NOW())`,
    [fromCurrency, toCurrency, rate, sourceName]
  );
}

// Converts `amount` from `fromCurrency` to `toCurrency`. Tries the live
// ExchangeRate-API adapter first (which has its own 24h in-memory cache);
// on any failure (missing key, API down, network error), falls back to the
// most recently persisted rate in the ExchangeRate table, and if that's
// empty too, degrades to source: "unavailable" instead of throwing. This
// endpoint always resolves 200 — external-provider outages are never a
// 5xx to the client, per the project's external-API contract.
async function convert(amount, fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) {
    return {
      amount,
      from: fromCurrency,
      to: toCurrency,
      convertedAmount: amount,
      rate: 1,
      source: "live",
      retrievedAt: new Date().toISOString(),
    };
  }

  try {
    const { rates, fetchedAt } = await exchangeRateAdapter.getRates(fromCurrency);
    const rate = rates[toCurrency];
    if (rate == null) {
      throw new AppError(502, `No exchange rate available for ${fromCurrency} -> ${toCurrency}`);
    }

    // Best-effort write to the DB-backed cache — a failure here shouldn't
    // fail a conversion that otherwise succeeded.
    persistRate(fromCurrency, toCurrency, rate, "ExchangeRate-API").catch(() => {});

    return {
      amount,
      from: fromCurrency,
      to: toCurrency,
      convertedAmount: amount * rate,
      rate,
      source: "live",
      retrievedAt: fetchedAt,
    };
  } catch (err) {
    const cached = await getCachedRate(fromCurrency, toCurrency);
    if (cached) {
      const rate = Number(cached.rate);
      return {
        amount,
        from: fromCurrency,
        to: toCurrency,
        convertedAmount: amount * rate,
        rate,
        source: "cached",
        retrievedAt: cached.retrievedAt,
      };
    }

    return {
      amount,
      from: fromCurrency,
      to: toCurrency,
      convertedAmount: null,
      rate: null,
      source: "unavailable",
      retrievedAt: null,
    };
  }
}

module.exports = { listCurrencies, convert };
