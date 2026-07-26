const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createSkyscannerAdapter,
  normalizeAirport,
  normalizeItinerary,
  normalizeSearchResult,
} = require("./skyscanner.adapter");

test("normalizeAirport pulls skyId/entityId out of navigation.relevantFlightParams", () => {
  const raw = {
    presentation: { title: "New York", suggestionTitle: "New York (Any)", subtitle: "United States" },
    navigation: {
      entityId: "27537542",
      entityType: "CITY",
      localizedName: "New York",
      relevantFlightParams: { skyId: "NYCA", entityId: "27537542", flightPlaceType: "CITY", localizedName: "New York" },
    },
  };

  assert.deepEqual(normalizeAirport(raw), {
    skyId: "NYCA",
    entityId: "27537542",
    name: "New York",
    subtitle: "United States",
    entityType: "CITY",
  });
});

test("normalizeItinerary extracts price, carrier, and leg timing from the first leg", () => {
  const raw = {
    id: "itin-1",
    price: { raw: 432.5, formatted: "$432.50" },
    legs: [
      {
        departure: "2026-08-01T08:00:00",
        arrival: "2026-08-01T11:00:00",
        durationInMinutes: 180,
        stopCount: 1,
        origin: { displayCode: "SFO" },
        destination: { displayCode: "JFK" },
        carriers: { marketing: [{ name: "United" }] },
      },
    ],
  };

  assert.deepEqual(normalizeItinerary(raw, "USD"), {
    id: "itin-1",
    price: 432.5,
    currency: "USD",
    carrier: "United",
    departureTime: "2026-08-01T08:00:00",
    arrivalTime: "2026-08-01T11:00:00",
    durationMinutes: 180,
    stopCount: 1,
    origin: "SFO",
    destination: "JFK",
  });
});

test("normalizeSearchResult surfaces context.status/sessionId alongside normalized itineraries", () => {
  const body = {
    status: true,
    data: {
      context: { status: "incomplete", sessionId: "session-1", totalResults: 1 },
      itineraries: [{ id: "itin-1", price: { raw: 100 }, legs: [{ carriers: {} }] }],
    },
  };

  const result = normalizeSearchResult(body, "USD");

  assert.equal(result.status, "incomplete");
  assert.equal(result.sessionId, "session-1");
  assert.equal(result.itineraries.length, 1);
  assert.equal(result.itineraries[0].price, 100);
});

test("searchAirport hits /flights/auto-complete with RapidAPI headers and normalizes results", async () => {
  const mockPayload = {
    status: true,
    data: [
      {
        presentation: { title: "San Francisco", subtitle: "United States" },
        navigation: { relevantFlightParams: { skyId: "SFOA", entityId: "27544008" } },
      },
    ],
  };
  let capturedHeaders;
  let capturedUrl;

  const fetchImpl = async (url, options) => {
    capturedUrl = url;
    capturedHeaders = options.headers;
    return { ok: true, status: 200, json: async () => mockPayload };
  };

  const adapter = createSkyscannerAdapter({
    fetchImpl,
    apiKey: "test-key",
    apiHost: "flights-sky.p.rapidapi.com",
  });
  const results = await adapter.searchAirport("San Francisco");

  assert.match(capturedUrl, /^https:\/\/flights-sky\.p\.rapidapi\.com\/flights\/auto-complete\?/);
  assert.equal(capturedHeaders["x-rapidapi-key"], "test-key");
  assert.equal(capturedHeaders["x-rapidapi-host"], "flights-sky.p.rapidapi.com");
  assert.equal(results.length, 1);
  assert.equal(results[0].skyId, "SFOA");
});

test("searchFlights sends fromEntityId/toEntityId/departDate and normalizes the itineraries", async () => {
  const mockPayload = {
    status: true,
    data: {
      context: { status: "complete", sessionId: "session-1", totalResults: 1 },
      itineraries: [
        {
          id: "itin-1",
          price: { raw: 200 },
          legs: [{ departure: "2026-08-01", arrival: "2026-08-01", durationInMinutes: 120, origin: {}, destination: {}, carriers: {} }],
        },
      ],
    },
  };
  let capturedUrl;

  const fetchImpl = async (url) => {
    capturedUrl = url;
    return { ok: true, status: 200, json: async () => mockPayload };
  };
  const adapter = createSkyscannerAdapter({ fetchImpl, apiKey: "test-key" });

  const result = await adapter.searchFlights({
    fromEntityId: "SFOA",
    toEntityId: "NYCA",
    departDate: "2026-08-01",
    currency: "EUR",
  });

  assert.match(capturedUrl, /\/flights\/search-one-way\?/);
  assert.match(capturedUrl, /fromEntityId=SFOA/);
  assert.match(capturedUrl, /toEntityId=NYCA/);
  assert.match(capturedUrl, /departDate=2026-08-01/);
  assert.equal(result.status, "complete");
  assert.equal(result.itineraries.length, 1);
  assert.equal(result.itineraries[0].price, 200);
  assert.equal(result.itineraries[0].currency, "EUR");
});

test("pollIncompleteSearch sends sessionId to /flights/search-incomplete", async () => {
  const mockPayload = {
    status: true,
    data: { context: { status: "complete", sessionId: "session-1", totalResults: 0 }, itineraries: [] },
  };
  let capturedUrl;

  const fetchImpl = async (url) => {
    capturedUrl = url;
    return { ok: true, status: 200, json: async () => mockPayload };
  };
  const adapter = createSkyscannerAdapter({ fetchImpl, apiKey: "test-key" });

  const result = await adapter.pollIncompleteSearch({ sessionId: "session-1" });

  assert.match(capturedUrl, /\/flights\/search-incomplete\?/);
  assert.match(capturedUrl, /sessionId=session-1/);
  assert.equal(result.status, "complete");
});

test("throws AppError(500) when no API key is configured", async () => {
  const adapter = createSkyscannerAdapter({ fetchImpl: async () => ({ ok: true, json: async () => ({}) }), apiKey: undefined });

  await assert.rejects(() => adapter.searchAirport("Paris"), (err) => {
    assert.equal(err.statusCode, 500);
    return true;
  });
});

test("throws AppError(502) on a non-OK response", async () => {
  const fetchImpl = async () => ({ ok: false, status: 429 });
  const adapter = createSkyscannerAdapter({ fetchImpl, apiKey: "test-key", maxRateLimitRetries: 0 });

  await assert.rejects(() => adapter.searchAirport("Paris"), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /temporarily busy/);
    return true;
  });
});

test("retries a rate-limited provider response before succeeding", async () => {
  let calls = 0;
  const sleeps = [];
  const fetchImpl = async () => {
    calls += 1;
    if (calls < 3) return { ok: false, status: 429, headers: { get: () => null } };
    return { ok: true, status: 200, json: async () => ({ status: true, data: [] }) };
  };
  const adapter = createSkyscannerAdapter({
    fetchImpl,
    apiKey: "test-key",
    sleep: async (ms) => sleeps.push(ms),
  });

  assert.deepEqual(await adapter.searchAirport("Rome"), []);
  assert.equal(calls, 3);
  assert.deepEqual(sleeps, [1000, 2000]);
});

test("throws AppError(502) when the provider reports status:false", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => ({ status: false, message: "rate limited" }) });
  const adapter = createSkyscannerAdapter({ fetchImpl, apiKey: "test-key" });

  await assert.rejects(() => adapter.searchAirport("Paris"), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /rate limited/);
    return true;
  });
});
