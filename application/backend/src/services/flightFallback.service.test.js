const test = require("node:test");
const assert = require("node:assert/strict");
const { estimateRoundTrip, findAirport, distanceKm, findNearestMajorAirport } = require("./flightFallback.service");

test("findAirport resolves real IATA airports for arbitrary dataset cities", () => {
  assert.equal(findAirport("Tokyo").code, "HND");
  assert.equal(findAirport("Rome, Italy").code, "FCO");
  assert.equal(findAirport("San Jose, CA").code, "SJC");
});

test("distanceKm calculates a plausible Tokyo to Rome distance", () => {
  const distance = distanceKm(findAirport("Tokyo"), findAirport("Rome"));
  assert.ok(distance > 9000 && distance < 11000);
});

test("estimateRoundTrip reflects locations, dates, travelers, duration, and price", () => {
  const result = estimateRoundTrip({
    origin: "Tokyo",
    destination: "Rome",
    departDate: "2026-08-05",
    returnDate: "2026-08-12",
    adults: 2,
  });
  assert.equal(result.originPlace.skyId, "HND");
  assert.equal(result.destinationPlace.skyId, "FCO");
  assert.match(result.outbound.departureTime, /^2026-08-05/);
  assert.match(result.return.departureTime, /^2026-08-12/);
  assert.ok(result.outbound.durationMinutes > 600);
  assert.ok(result.totalPrice > 0);
  assert.equal(result.estimated, true);
});

test("findNearestMajorAirport resolves cities served only by a medium airport", () => {
  // These all returned null while the search was restricted to large_airport,
  // so a well-formed "Fargo, ND 58102" failed with "No airport was found".
  assert.equal(findNearestMajorAirport({ latitude: 46.8772, longitude: -96.7898 }).code, "FAR");
  assert.equal(findNearestMajorAirport({ latitude: 45.6796, longitude: -111.0384 }).code, "BZN");
  assert.equal(findNearestMajorAirport({ latitude: 45.7833, longitude: -108.5007 }).code, "BIL");
  assert.equal(findNearestMajorAirport({ latitude: 58.3019, longitude: -134.4197 }).code, "JNU");
});

test("findNearestMajorAirport still prefers a large hub when one is in range", () => {
  // Hercules has no airport of its own and several closer medium fields, but
  // must keep resolving to SFO rather than dropping to a general aviation strip.
  assert.equal(findNearestMajorAirport({ latitude: 38.0171, longitude: -122.2886 }).code, "SFO");
  assert.equal(findNearestMajorAirport({ latitude: 37.7749, longitude: -122.4194 }).code, "SFO");
  assert.equal(findNearestMajorAirport({ latitude: 30.2672, longitude: -97.7431 }).code, "AUS");
  assert.equal(findNearestMajorAirport({ latitude: 47.6062, longitude: -122.3321 }).code, "SEA");
});

test("findNearestMajorAirport returns null for coordinates with nothing in range", () => {
  // Mid Pacific, and non-numeric input.
  assert.equal(findNearestMajorAirport({ latitude: 0, longitude: -150 }), null);
  assert.equal(findNearestMajorAirport({ latitude: "abc", longitude: -122 }), null);
  assert.equal(findNearestMajorAirport(null), null);
});
