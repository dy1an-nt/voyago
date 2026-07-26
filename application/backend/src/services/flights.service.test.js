const test = require("node:test");
const assert = require("node:assert/strict");
const {
  searchAirports, searchFlights, pollSearch, recommendRoundTrip, bestItinerary, selectSearchablePlace, searchAirportWithRetry,
} = require("./flights.service");

function fakeAdapter({ searchAirport, searchFlightsImpl, pollIncompleteSearch } = {}) {
  return {
    searchAirport: searchAirport ?? (async () => []),
    searchFlights: searchFlightsImpl ?? (async () => ({ status: "complete", sessionId: null, itineraries: [] })),
    pollIncompleteSearch: pollIncompleteSearch ?? (async () => ({ status: "complete", sessionId: null, itineraries: [] })),
  };
}

test("searchAirports delegates to the adapter", async () => {
  const adapter = fakeAdapter({ searchAirport: async (query) => [{ skyId: query }] });
  const results = await searchAirports("Paris", { adapter });
  assert.deepEqual(results, [{ skyId: "Paris" }]);
});

test("searchFlights returns immediately when the first response is already complete", async () => {
  let pollCalls = 0;
  const adapter = fakeAdapter({
    searchFlightsImpl: async () => ({ status: "complete", sessionId: "s1", itineraries: [{ id: "a" }] }),
    pollIncompleteSearch: async () => {
      pollCalls += 1;
      return { status: "complete", sessionId: "s1", itineraries: [] };
    },
  });

  const result = await searchFlights({ fromEntityId: "SFOA", toEntityId: "NYCA", departDate: "2026-08-01" }, { adapter });

  assert.equal(result.status, "complete");
  assert.equal(pollCalls, 0);
});

test("searchFlights polls through an injected sleep until status resolves to complete", async () => {
  let pollCalls = 0;
  const sleeps = [];
  const adapter = fakeAdapter({
    searchFlightsImpl: async () => ({ status: "incomplete", sessionId: "s1", itineraries: [] }),
    pollIncompleteSearch: async ({ sessionId }) => {
      pollCalls += 1;
      assert.equal(sessionId, "s1");
      return pollCalls < 2
        ? { status: "incomplete", sessionId: "s1", itineraries: [] }
        : { status: "complete", sessionId: "s1", itineraries: [{ id: "final" }] };
    },
  });

  const result = await searchFlights(
    { fromEntityId: "SFOA", toEntityId: "NYCA", departDate: "2026-08-01" },
    { adapter, sleep: async (ms) => sleeps.push(ms), maxPollAttempts: 3, pollIntervalMs: 1500 }
  );

  assert.equal(result.status, "complete");
  assert.equal(result.itineraries[0].id, "final");
  assert.equal(pollCalls, 2);
  assert.deepEqual(sleeps, [1500, 1500]);
});

test("searchFlights gives up after maxPollAttempts and returns the last incomplete result", async () => {
  let pollCalls = 0;
  const adapter = fakeAdapter({
    searchFlightsImpl: async () => ({ status: "incomplete", sessionId: "s1", itineraries: [] }),
    pollIncompleteSearch: async () => {
      pollCalls += 1;
      return { status: "incomplete", sessionId: "s1", itineraries: [] };
    },
  });

  const result = await searchFlights(
    { fromEntityId: "SFOA", toEntityId: "NYCA", departDate: "2026-08-01" },
    { adapter, sleep: async () => {}, maxPollAttempts: 2, pollIntervalMs: 0 }
  );

  assert.equal(result.status, "incomplete");
  assert.equal(pollCalls, 2);
});

test("pollSearch delegates straight to the adapter", async () => {
  const adapter = fakeAdapter({
    pollIncompleteSearch: async ({ sessionId }) => ({ status: "complete", sessionId, itineraries: [] }),
  });

  const result = await pollSearch({ sessionId: "s2" }, { adapter });
  assert.equal(result.sessionId, "s2");
  assert.equal(result.status, "complete");
});

test("bestItinerary balances price, duration, and stops", () => {
  const itineraries = [
    { id: "cheap-but-bad", price: 320, durationMinutes: 2200, stopCount: 2 },
    { id: "recommended", price: 600, durationMinutes: 700, stopCount: 0 },
    { id: "expensive", price: 900, durationMinutes: 650, stopCount: 0 },
    { id: "missing-price", durationMinutes: 600 },
  ];
  assert.equal(bestItinerary(itineraries).id, "recommended");
});

test("selectSearchablePlace resolves ambiguous San Jose to the US city for a US origin", () => {
  const results = [
    { skyId: "SJO", name: "San Jose Juan Santamaria", subtitle: "Costa Rica", entityType: "AIRPORT" },
    { skyId: "SJCA", name: "San Jose", subtitle: "United States", entityType: "CITY" },
    { skyId: "SJC", name: "San Jose International", subtitle: "United States", entityType: "AIRPORT" },
  ];
  assert.equal(selectSearchablePlace(results, "San Jose", { market: "US", role: "origin" }).skyId, "SJCA");
  assert.equal(selectSearchablePlace(results, "San Jose, CA", { market: "US", role: "origin" }).skyId, "SJCA");
});

test("selectSearchablePlace keeps an international destination outside the US", () => {
  const results = [
    { skyId: "TYOA", name: "Tokyo", subtitle: "Japan", entityType: "CITY" },
    { skyId: "TYO-US", name: "Tokyo", subtitle: "United States", entityType: "CITY" },
  ];
  assert.equal(selectSearchablePlace(results, "Tokyo", { market: "US", role: "destination" }).skyId, "TYOA");
});

test("searchAirportWithRetry recovers from transient empty provider responses", async () => {
  let calls = 0;
  const sleeps = [];
  const adapter = fakeAdapter({
    searchAirport: async () => {
      calls += 1;
      return calls < 3 ? [] : [{ skyId: "TYOA", name: "Tokyo" }];
    },
  });
  const results = await searchAirportWithRetry(adapter, "Tokyo", async (ms) => sleeps.push(ms));
  assert.equal(results[0].skyId, "TYOA");
  assert.equal(calls, 3);
  assert.deepEqual(sleeps, [350, 700]);
});

test("recommendRoundTrip resolves places and combines outbound and return quotes", async () => {
  const calls = [];
  const adapter = fakeAdapter({
    searchAirport: async (query) => query === "San Francisco"
      ? [{ skyId: "SFOA", name: "San Francisco", subtitle: "United States" }]
      : [{ skyId: "TYOA", name: "Tokyo", subtitle: "Japan" }],
    searchFlightsImpl: async (params) => {
      calls.push(params);
      const outbound = params.fromEntityId === "SFOA";
      return {
        status: "complete",
        sessionId: null,
        itineraries: [{
          id: outbound ? "out" : "back",
          price: outbound ? 450 : 400,
          currency: "USD",
          durationMinutes: outbound ? 660 : 600,
          origin: outbound ? "SFO" : "NRT",
          destination: outbound ? "NRT" : "SFO",
        }],
      };
    },
  });

  const result = await recommendRoundTrip({
    origin: "San Francisco",
    destination: "Tokyo",
    departDate: "2026-08-01",
    returnDate: "2026-08-10",
    adults: 2,
    currency: "USD",
  }, { adapter, sleep: async () => {} });

  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map((call) => call.departDate).sort(), ["2026-08-01", "2026-08-10"]);
  assert.equal(result.outbound.id, "out");
  assert.equal(result.return.id, "back");
  assert.equal(result.totalPrice, 850);
  assert.equal(result.originPlace.skyId, "SFOA");
  assert.equal(result.destinationPlace.skyId, "TYOA");
});

test("recommendRoundTrip rejects when either direction has no quote", async () => {
  const adapter = fakeAdapter({
    searchAirport: async (query) => [{ skyId: query === "A" ? "AAAA" : "BBBB", name: query }],
    searchFlightsImpl: async (params) => ({
      status: "complete",
      sessionId: null,
      itineraries: params.fromEntityId === "AAAA" ? [{ id: "out", price: 100 }] : [],
    }),
  });

  await assert.rejects(
    () => recommendRoundTrip({ origin: "A", destination: "B", departDate: "2026-08-01", returnDate: "2026-08-02" }, { adapter }),
    (error) => error.statusCode === 404
  );
});
