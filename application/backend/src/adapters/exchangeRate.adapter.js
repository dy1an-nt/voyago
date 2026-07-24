const AppError = require("../utils/AppError");

const BASE_URL = "https://v6.exchangerate-api.com/v6";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Free tier caps at 1500 calls/month (~50/day), so rates are cached per base
// currency for a full day instead of being fetched on every request.
function createExchangeRateAdapter({
  fetchImpl = fetch,
  apiKey = process.env.EXCHANGE_RATE_API_KEY,
  baseUrl = BASE_URL,
  now = () => Date.now(),
  ttlMs = ONE_DAY_MS,
  cache = new Map(),
} = {}) {
  async function getRates(baseCurrency = "USD") {
    const cached = cache.get(baseCurrency);
    if (cached && now() - cached.fetchedAtMs < ttlMs) {
      return cached.data;
    }

    if (!apiKey) {
      throw new AppError(500, "EXCHANGE_RATE_API_KEY is not configured");
    }

    let response;
    try {
      response = await fetchImpl(`${baseUrl}/${apiKey}/latest/${baseCurrency}`);
    } catch (err) {
      throw new AppError(502, `ExchangeRate-API request failed: ${err.message}`);
    }

    if (!response.ok) {
      throw new AppError(502, `ExchangeRate-API responded with ${response.status}`);
    }

    const raw = await response.json();
    if (raw.result !== "success") {
      throw new AppError(502, `ExchangeRate-API error: ${raw["error-type"] ?? "unknown"}`);
    }

    const fetchedAtMs = now();
    const data = {
      base: raw.base_code ?? baseCurrency,
      rates: raw.conversion_rates ?? {},
      fetchedAt: new Date(fetchedAtMs).toISOString(),
    };

    cache.set(baseCurrency, { data, fetchedAtMs });
    return data;
  }

  async function convert(amount, fromCurrency, toCurrency) {
    if (fromCurrency === toCurrency) return amount;

    const { base, rates } = await getRates(fromCurrency);
    const rate = base === fromCurrency ? rates[toCurrency] : undefined;
    if (rate == null) {
      throw new AppError(502, `No exchange rate available for ${fromCurrency} -> ${toCurrency}`);
    }

    return amount * rate;
  }

  return { getRates, convert };
}

module.exports = { createExchangeRateAdapter };
