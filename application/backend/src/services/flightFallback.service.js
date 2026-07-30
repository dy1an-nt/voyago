const airports = require("../data/airports.json");
const AppError = require("../utils/AppError");

function normalized(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();
}

function cityPart(location) {
  return normalized(String(location || "").split(",")[0]);
}

function findAirport(location) {
  const city = cityPart(location);
  const score = (airport) => {
    let value = airport.type === "large_airport" ? 100 : 20;
    const name = normalized(airport.name);
    if (name.startsWith(city)) value += 30;
    else if (name.includes(city)) value += 15;
    if (name.includes("international")) value += 5;
    return value;
  };
  const candidates = airports
    .filter((airport) => normalized(airport.city) === city)
    .sort((a, b) => score(b) - score(a));
  if (candidates.length) return candidates[0];

  const partial = airports
    .filter((airport) => normalized(airport.city).includes(city) || city.includes(normalized(airport.city)))
    .sort((a, b) => score(b) - score(a));
  if (partial.length) return partial[0];
  throw new AppError(404, `No airport was found near ${location}`);
}

function distanceKm(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const lat1 = radians(from.lat);
  const lat2 = radians(to.lat);
  const deltaLat = lat2 - lat1;
  const deltaLon = radians(to.lon - from.lon);
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// OurAirports classifies plenty of scheduled-service fields as medium_airport,
// including Fargo (FAR), Bozeman (BZN) and Billings (BIL). Searching only
// large_airport discarded 778 of the 873 US entries and left whole states -
// Montana, the Dakotas, Alaska, western Colorado - with no origin airport
// within range at all, so a well-formed "Fargo, ND 58102" failed outright.
// Large hubs are still tried first, so every origin that already resolved
// keeps resolving to exactly the same airport; medium fields are consulted
// only when nothing larger is in range.
function findNearestMajorAirport(coordinates, maxDistanceKm = 250) {
  const origin = { lat: Number(coordinates?.latitude), lon: Number(coordinates?.longitude) };
  if (!Number.isFinite(origin.lat) || !Number.isFinite(origin.lon)) return null;
  const nearestOfType = (type) => airports
    .filter((airport) => airport.type === type)
    .map((airport) => ({ airport, distance: distanceKm(origin, airport) }))
    .filter(({ distance }) => distance <= maxDistanceKm)
    // Prefer a clearly identified international hub when it is reasonably
    // close, then use distance. This resolves Hercules, CA to SFO rather than
    // failing because Hercules itself has no airport market.
    .sort((a, b) => {
      const aScore = a.distance - (/international/i.test(a.airport.name) ? 25 : 0);
      const bScore = b.distance - (/international/i.test(b.airport.name) ? 25 : 0);
      return aScore - bScore;
    })[0]?.airport || null;
  return nearestOfType("large_airport") || nearestOfType("medium_airport");
}

function leg(from, to, date, price, durationMinutes) {
  const departure = new Date(`${date}T08:00:00`);
  const arrival = new Date(departure.getTime() + durationMinutes * 60000);
  return {
    id: `estimate-${from.code}-${to.code}-${date}`,
    price,
    currency: "USD",
    carrier: "Estimated round trip",
    departureTime: departure.toISOString(),
    arrivalTime: arrival.toISOString(),
    durationMinutes,
    stopCount: 0,
    origin: from.code,
    destination: to.code,
  };
}

function estimateRoundTrip(params, resolvedAirports = {}) {
  const origin = resolvedAirports.origin || findAirport(params.origin);
  const destination = resolvedAirports.destination || findAirport(params.destination);
  const distance = distanceKm(origin, destination);
  const adults = Math.max(1, Number(params.adults) || 1);
  const durationMinutes = Math.round((distance / 850) * 60 + 75);
  const eachWay = Math.round((95 + distance * 0.085) * adults);
  const outbound = leg(origin, destination, params.departDate, eachWay, durationMinutes);
  const inbound = leg(destination, origin, params.returnDate, eachWay, durationMinutes);

  return {
    originPlace: { skyId: origin.code, entityId: origin.code, name: origin.name, subtitle: origin.country === "US" ? `${origin.city}, United States` : origin.city, entityType: "AIRPORT" },
    destinationPlace: { skyId: destination.code, entityId: destination.code, name: destination.name, subtitle: destination.country === "US" ? `${destination.city}, United States` : destination.city, entityType: "AIRPORT" },
    outbound,
    return: inbound,
    totalPrice: eachWay * 2,
    currency: "USD",
    searchedAt: new Date().toISOString(),
    estimated: true,
  };
}

module.exports = { estimateRoundTrip, findAirport, findNearestMajorAirport, distanceKm };
