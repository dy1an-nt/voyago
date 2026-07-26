const test = require("node:test");
const assert = require("node:assert/strict");
const { estimateRoundTrip, findAirport, distanceKm } = require("./flightFallback.service");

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
