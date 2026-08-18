const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const { createGeoapifyAdapter } = require("../adapters/geoapify.adapter");

const CATEGORY_FILTERS = {
  All: ["tourism.attraction", "entertainment", "catering", "accommodation", "commercial"],
  "Food Stop": ["catering"],
  Accommodation: ["accommodation"],
  Attraction: ["tourism.attraction", "entertainment"],
  Shop: ["commercial"],
};
const cache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

async function getDestination(destinationId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT destination_id AS destinationId, latitude, longitude
     FROM Destination WHERE destination_id = ?`,
    [destinationId]
  );
  return rows[0] || null;
}

async function listForDestination(destinationId, poiType, dbPool = pool) {
  const params = [destinationId];
  let typeClause = "";
  if (poiType && poiType !== "All") {
    typeClause = " AND p.poi_type = ?";
    params.push(poiType);
  }
  const [rows] = await dbPool.execute(
    `SELECT p.poi_id AS poiId, p.destination_id AS destinationId, p.name,
            p.poi_type AS poiType, p.description, p.address, p.latitude, p.longitude,
            p.estimated_cost AS estimatedCost, p.currency_code AS currencyCode,
            fs.cuisine_type AS cuisineType, fs.price_level AS priceLevel,
            a.attraction_type AS attractionType, s.shop_type AS shopType
     FROM PointOfInterest p
     LEFT JOIN FoodStop fs ON fs.poi_id = p.poi_id
     LEFT JOIN Attraction a ON a.poi_id = p.poi_id
     LEFT JOIN Shop s ON s.poi_id = p.poi_id
     WHERE p.destination_id = ?${typeClause}
     ORDER BY p.poi_type ASC, p.name ASC`,
    params
  );
  return rows.map((row) => ({
    ...row,
    latitude: row.latitude == null ? null : Number(row.latitude),
    longitude: row.longitude == null ? null : Number(row.longitude),
    estimatedCost: row.estimatedCost == null ? null : Number(row.estimatedCost),
  }));
}

async function findCached(place, destinationId, dbPool) {
  const [rows] = await dbPool.execute(
    `SELECT poi_id AS poiId FROM PointOfInterest
     WHERE destination_id = ? AND name = ?
       AND ABS(latitude - ?) < 0.00001 AND ABS(longitude - ?) < 0.00001
     LIMIT 1`,
    [destinationId, place.name, place.latitude, place.longitude]
  );
  return rows[0]?.poiId || null;
}

async function persistPlace(place, destinationId, dbPool = pool) {
  let poiId = await findCached(place, destinationId, dbPool);
  if (!poiId) {
    const [result] = await dbPool.execute(
      `INSERT INTO PointOfInterest
         (destination_id, name, poi_type, description, address, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [destinationId, place.name.slice(0, 150), place.poiType, place.description?.slice(0, 1000) || null,
        place.address?.slice(0, 255) || null, place.latitude, place.longitude]
    );
    poiId = result.insertId;
  }

  if (place.poiType === "Food Stop") {
    await dbPool.execute(`INSERT IGNORE INTO FoodStop (poi_id) VALUES (?)`, [poiId]);
  } else if (place.poiType === "Accommodation") {
    await dbPool.execute(`INSERT IGNORE INTO Accommodation (poi_id) VALUES (?)`, [poiId]);
  } else if (place.poiType === "Attraction") {
    await dbPool.execute(`INSERT IGNORE INTO Attraction (poi_id) VALUES (?)`, [poiId]);
  } else if (place.poiType === "Shop") {
    await dbPool.execute(`INSERT IGNORE INTO Shop (poi_id) VALUES (?)`, [poiId]);
  }
  return poiId;
}

async function refresh(destinationId, poiType = "All", limit = 20, deps = {}) {
  const {
    dbPool = pool,
    placesAdapter = createGeoapifyAdapter(),
    now = Date.now,
    resultCache = cache,
  } = deps;
  const destination = await getDestination(destinationId, dbPool);
  if (!destination) throw new AppError(404, "Destination not found");
  if (destination.latitude == null || destination.longitude == null) {
    throw new AppError(409, "Destination coordinates are unavailable");
  }

  const cacheKey = `${destinationId}:${poiType}:${limit}`;
  const cached = resultCache.get(cacheKey);
  if (cached && now() - cached.savedAt < CACHE_TTL_MS) {
    return { source: "cache", results: cached.results };
  }

  let places;
  try {
    places = await placesAdapter.searchNearbyPlaces({
      latitude: Number(destination.latitude),
      longitude: Number(destination.longitude),
      categories: CATEGORY_FILTERS[poiType],
      radius: 10000,
      limit,
    });
  } catch (err) {
    return { source: "cache", results: await listForDestination(destinationId, poiType, dbPool) };
  }
  for (const place of places) await persistPlace(place, destinationId, dbPool);
  const results = await listForDestination(destinationId, poiType, dbPool);
  resultCache.set(cacheKey, { savedAt: now(), results });
  return { source: "live", results };
}

module.exports = { CATEGORY_FILTERS, getDestination, listForDestination, persistPlace, refresh };
