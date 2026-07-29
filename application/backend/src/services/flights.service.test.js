const test = require("node:test");
const assert = require("node:assert/strict");
const {
  searchAirports, searchFlights, pollSearch, recommendRoundTrip, bestItinerary, selectSearchablePlace, searchAirportWithRetry, resolveSearchablePlace, resolveFallbackAirport, isExplicitUSLocation,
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

test("state plus ZIP is recognized as US input and rejects Santa Clara, Cuba", () => {
  assert.equal(isExplicitUSLocation("Santa Clara, CA, 95050"), true);
  assert.throws(
    () => selectSearchablePlace([
      { skyId: "SNU", name: "Abel Santamaria Airport", subtitle: "Santa Clara, Cuba", entityType: "AIRPORT" },
    ], "Santa Clara, CA, 95050", { market: "US", role: "origin" }),
    (error) => error.statusCode === 404
  );
});

test("resolveSearchablePlace finds SFO for a Hercules postal address", async () => {
  const queries = [];
  const adapter = fakeAdapter({
    searchAirport: async (query) => {
      queries.push(query);
      return [];
    },
  });
  const geocoder = {
    geocode: async (query) => {
      assert.equal(query, "Hercules, CA, 94547");
      return { latitude: 38.0171, longitude: -122.2886 };
    },
  };

  const result = await resolveSearchablePlace(
    adapter,
    "Hercules, CA, 94547",
    { market: "US", role: "origin" },
    { geocoder, sleep: async () => {} }
  );

  assert.equal(result.skyId, "SFO");
  assert.equal(queries.length, 0);
});

test("resolveSearchablePlace finds SJC instead of Cuba for Santa Clara, CA", async () => {
  const adapter = fakeAdapter({
    searchAirport: async () => [
      { skyId: "SNU", name: "Abel Santamaria Airport", subtitle: "Santa Clara, Cuba", entityType: "AIRPORT" },
    ],
  });
  const geocoder = { geocode: async () => ({ latitude: 37.3541, longitude: -121.9552 }) };
  const result = await resolveSearchablePlace(
    adapter,
    "Santa Clara, CA, 95050",
    { market: "US", role: "origin" },
    { geocoder, sleep: async () => {} }
  );
  assert.equal(result.skyId, "SJC");
});

test("South Bay and San Francisco addresses resolve to the correct regional airport", async (t) => {
  const cases = [
    ["Campbell, California, 95008", 37.2872, -121.9500, "SJC"],
    ["Santa Clara, California, 95050", 37.3541, -121.9552, "SJC"],
    ["San Jose, California, 95113", 37.3382, -121.8863, "SJC"],
    ["Cupertino, California, 95014", 37.3230, -122.0322, "SJC"],
    ["Sunnyvale, California, 94086", 37.3688, -122.0363, "SJC"],
    ["Milpitas, California, 95035", 37.4323, -121.8996, "SJC"],
    ["Los Gatos, California, 95030", 37.2358, -121.9624, "SJC"],
    ["Saratoga, California, 95070", 37.2638, -122.0230, "SJC"],
    ["Mountain View, California, 94040", 37.3861, -122.0839, "SJC"],
    ["Morgan Hill, California, 95037", 37.1305, -121.6544, "SJC"],
    ["San Francisco, California, 94103", 37.7749, -122.4194, "SFO"],
    ["Daly City, California, 94015", 37.6879, -122.4702, "SFO"],
    ["South San Francisco, California, 94080", 37.6547, -122.4077, "SFO"],
    ["San Bruno, California, 94066", 37.6305, -122.4111, "SFO"],
    ["Millbrae, California, 94030", 37.5985, -122.3872, "SFO"],
    ["Burlingame, California, 94010", 37.5779, -122.3481, "SFO"],
    ["San Mateo, California, 94401", 37.5630, -122.3255, "SFO"],
    ["Pacifica, California, 94044", 37.6138, -122.4869, "SFO"],
    ["Half Moon Bay, California, 94019", 37.4636, -122.4286, "SFO"],
    ["Hillsborough, California, 94010", 37.5741, -122.3794, "SFO"],
  ];

  for (const [address, latitude, longitude, expected] of cases) {
    await t.test(address, async () => {
      const adapter = fakeAdapter({
        searchAirport: async () => [{
          skyId: "YBL",
          name: "Campbell River Airport",
          subtitle: "British Columbia, Canada",
          entityType: "AIRPORT",
        }],
      });
      const geocoder = { geocode: async (query) => {
        assert.equal(query, address);
        return { latitude, longitude };
      } };
      const result = await resolveSearchablePlace(
        adapter,
        address,
        { market: "US", role: "origin" },
        { geocoder, sleep: async () => {} }
      );
      assert.equal(result.skyId, expected);
    });
  }
});

test("resolveFallbackAirport finds SFO when the live provider is unavailable", async () => {
  const geocoder = { geocode: async () => ({ latitude: 38.0171, longitude: -122.2886 }) };
  const airport = await resolveFallbackAirport("Hercules, CA, 94547", { geocoder });
  assert.equal(airport.code, "SFO");
});

test("resolveFallbackAirport geocodes Campbell, CA instead of matching Campbell River", async () => {
  let geocodeQuery = null;
  const geocoder = { geocode: async (query) => {
    geocodeQuery = query;
    return { latitude: 37.2872, longitude: -121.95 };
  } };
  const airport = await resolveFallbackAirport("Campbell, CA, 95008", { geocoder });
  assert.equal(geocodeQuery, "Campbell, CA, 95008");
  assert.equal(airport.code, "SJC");
});

test("recommendRoundTrip estimates from SFO after a live provider failure", async () => {
  const adapter = fakeAdapter({
    searchAirport: async () => { throw new Error("provider unavailable"); },
  });
  const geocoder = {
    geocode: async (query) => query.startsWith("Hercules")
      ? { latitude: 38.0171, longitude: -122.2886 }
      : { latitude: 35.6762, longitude: 139.6503 },
  };
  const result = await recommendRoundTrip({
    origin: "Hercules, CA, 94547",
    destination: "Tokyo, Japan",
    departDate: "2026-08-01",
    returnDate: "2026-08-10",
  }, { adapter, geocoder, fallbackOnError: true });
  assert.equal(result.originPlace.skyId, "SFO");
  assert.equal(result.estimated, true);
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
