const test = require("node:test");
const assert = require("node:assert/strict");
const { searchAirports, searchFlights, pollSearch } = require("./flights.service");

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
