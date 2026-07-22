const test = require("node:test");
const assert = require("node:assert/strict");
const { createExchangeRateAdapter } = require("./exchangeRate.adapter");

// why we test it this way: ExchangeRate API's free tier caps out at 1500
// calls/month, so hitting the real endpoint on every test run isn't an
// option. fetchImpl is passed in as a parameter specifically so we can swap
// in a fake response here and run the whole suite offline - no API key
// needed, no network flakiness, no burning our quota just from running
// `npm test`. Using node:test instead of Jest/Mocha because it ships with
// Node already, so there's nothing extra to install for a class project.
// Each test below checks one behavior we actually rely on in production:
// does the 24h cache stop us from re hitting the API on every request, does
// an expired cache correctly refetch, and does a missing API key or a bad
// API response fail loudly (AppError) instead of silently returning wrong
// numbers to a trip's budget. Used Claude code to help with these test

function mockResponse(baseCode = "USD") {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      result: "success",
      base_code: baseCode,
      conversion_rates: { EUR: 0.9, JPY: 150 },
    }),
  };
}

test("getRates fetches and normalizes on a cold cache", async () => {
  let callCount = 0;
  const fetchImpl = async (url) => {
    callCount += 1;
    assert.match(url, /\/v6\/test-key\/latest\/USD$/);
    return mockResponse();
  };

  const adapter = createExchangeRateAdapter({ fetchImpl, apiKey: "test-key" });
  const result = await adapter.getRates("USD");

  assert.equal(callCount, 1);
  assert.equal(result.base, "USD");
  assert.deepEqual(result.rates, { EUR: 0.9, JPY: 150 });
});

test("getRates serves from cache within the TTL instead of refetching", async () => {
  let callCount = 0;
  const fetchImpl = async () => {
    callCount += 1;
    return mockResponse();
  };
  let currentTime = 1_000_000;

  const adapter = createExchangeRateAdapter({
    fetchImpl,
    apiKey: "test-key",
    now: () => currentTime,
  });

  await adapter.getRates("USD");
  currentTime += 60_000; // 1 minute later, well within the 24h TTL
  await adapter.getRates("USD");

  assert.equal(callCount, 1);
});

test("getRates refetches once the TTL has expired", async () => {
  let callCount = 0;
  const fetchImpl = async () => {
    callCount += 1;
    return mockResponse();
  };
  let currentTime = 1_000_000;

  const adapter = createExchangeRateAdapter({
    fetchImpl,
    apiKey: "test-key",
    now: () => currentTime,
  });

  await adapter.getRates("USD");
  currentTime += 25 * 60 * 60 * 1000; // 25 hours later, past the 24h TTL
  await adapter.getRates("USD");

  assert.equal(callCount, 2);
});

test("getRates caches independently per base currency", async () => {
  let callCount = 0;
  const fetchImpl = async (url) => {
    callCount += 1;
    return mockResponse(url.endsWith("/EUR") ? "EUR" : "USD");
  };

  const adapter = createExchangeRateAdapter({ fetchImpl, apiKey: "test-key" });

  await adapter.getRates("USD");
  await adapter.getRates("EUR");
  await adapter.getRates("USD");

  assert.equal(callCount, 2);
});

test("getRates throws AppError(500) when no API key is configured", async () => {
  const adapter = createExchangeRateAdapter({ fetchImpl: async () => mockResponse(), apiKey: undefined });

  await assert.rejects(() => adapter.getRates("USD"), (err) => {
    assert.equal(err.statusCode, 500);
    return true;
  });
});

test("getRates throws AppError(502) when the API reports an error result", async () => {
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ result: "error", "error-type": "invalid-key" }),
  });
  const adapter = createExchangeRateAdapter({ fetchImpl, apiKey: "test-key" });

  await assert.rejects(() => adapter.getRates("USD"), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /invalid-key/);
    return true;
  });
});

test("convert multiplies the amount by the looked-up rate", async () => {
  const adapter = createExchangeRateAdapter({ fetchImpl: async () => mockResponse(), apiKey: "test-key" });

  assert.equal(await adapter.convert(10, "USD", "EUR"), 9);
});

test("convert returns the amount unchanged for same-currency conversion", async () => {
  const adapter = createExchangeRateAdapter({ fetchImpl: async () => mockResponse(), apiKey: "test-key" });

  assert.equal(await adapter.convert(42, "USD", "USD"), 42);
});
