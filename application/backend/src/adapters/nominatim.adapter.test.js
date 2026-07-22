const test = require("node:test");
const assert = require("node:assert/strict");
const { createNominatimAdapter, normalizeResult } = require("./nominatim.adapter");

test("normalizeResult coerces lat/lon to numbers", () => {
  const raw = { lat: "48.8566", lon: "2.3522", display_name: "Paris, France", type: "city" };

  assert.deepEqual(normalizeResult(raw), {
    latitude: 48.8566,
    longitude: 2.3522,
    displayName: "Paris, France",
    type: "city",
  });
});

test("geocode sends a descriptive User-Agent and returns the top match", async () => {
  const mockPayload = [
    { lat: "48.8566", lon: "2.3522", display_name: "Paris, France", type: "city" },
  ];
  let capturedHeaders;

  const fetchImpl = async (url, options) => {
    assert.match(url, /q=Paris/);
    capturedHeaders = options.headers;
    return { ok: true, status: 200, json: async () => mockPayload };
  };

  const adapter = createNominatimAdapter({ fetchImpl, userAgent: "SciberDragons/1.0 (test@sfsu.edu)" });
  const result = await adapter.geocode("Paris");

  assert.equal(capturedHeaders["User-Agent"], "SciberDragons/1.0 (test@sfsu.edu)");
  assert.equal(result.displayName, "Paris, France");
});

test("geocode returns null when there are no matches", async () => {
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => [] });
  const adapter = createNominatimAdapter({ fetchImpl, userAgent: "test-agent" });

  assert.equal(await adapter.geocode("Nowhereville"), null);
});

test("geocode throws AppError(502) on a non-OK response", async () => {
  const fetchImpl = async () => ({ ok: false, status: 503 });
  const adapter = createNominatimAdapter({ fetchImpl, userAgent: "test-agent" });

  await assert.rejects(() => adapter.geocode("Paris"), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /responded with 503/);
    return true;
  });
});

test("geocode throws AppError(502) when the network call fails", async () => {
  const fetchImpl = async () => {
    throw new Error("dns failure");
  };
  const adapter = createNominatimAdapter({ fetchImpl, userAgent: "test-agent" });

  await assert.rejects(() => adapter.geocode("Paris"), (err) => {
    assert.equal(err.statusCode, 502);
    assert.match(err.message, /dns failure/);
    return true;
  });
});

// Fake clock: `now` is a plain counter and `sleep` advances it directly
// instead of actually waiting, so these tests verify the 1/sec throttle
// spacing without slowing the suite down.
function createFakeClock() {
  let currentTime = 0;
  return {
    now: () => currentTime,
    sleep: async (ms) => {
      currentTime += ms;
    },
  };
}

test("geocode does not delay a single request", async () => {
  const { now, sleep } = createFakeClock();
  let fetchTime;
  const fetchImpl = async () => {
    fetchTime = now();
    return { ok: true, status: 200, json: async () => [] };
  };

  const adapter = createNominatimAdapter({ fetchImpl, userAgent: "test-agent", now, sleep });
  await adapter.geocode("Paris");

  assert.equal(fetchTime, 0);
});

test("geocode throttles back-to-back requests to at least 1/sec", async () => {
  const { now, sleep } = createFakeClock();
  const fetchTimes = [];
  const fetchImpl = async () => {
    fetchTimes.push(now());
    return { ok: true, status: 200, json: async () => [] };
  };

  const adapter = createNominatimAdapter({ fetchImpl, userAgent: "test-agent", now, sleep, minIntervalMs: 1000 });

  await Promise.all([adapter.geocode("Paris"), adapter.geocode("Lyon"), adapter.geocode("Nice")]);

  assert.deepEqual(fetchTimes, [0, 1000, 2000]);
});

test("geocode does not re-delay once enough real time has already passed", async () => {
  const { now, sleep } = createFakeClock();
  const fetchTimes = [];
  const fetchImpl = async () => {
    fetchTimes.push(now());
    return { ok: true, status: 200, json: async () => [] };
  };

  const adapter = createNominatimAdapter({ fetchImpl, userAgent: "test-agent", now, sleep, minIntervalMs: 1000 });

  await adapter.geocode("Paris");
  await sleep(1500); // simulate the caller doing other work between requests
  await adapter.geocode("Lyon");

  assert.deepEqual(fetchTimes, [0, 1500]);
});
