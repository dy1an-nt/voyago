const pool = require("../db/pool");

const DESTINATION_FIELDS = `d.destination_id AS destinationId, d.city AS name,
       d.location_name AS locationName, d.latitude, d.longitude,
       c.name AS countryName, c.country_code AS countryCode`;

function truncate(value, max) {
  if (value == null) return null;
  return value.length > max ? value.slice(0, max) : value;
}

async function findCountryByCode(countryCode, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT country_id AS countryId, name, country_code AS countryCode
     FROM Country
     WHERE country_code = ?`,
    [countryCode]
  );
  return rows[0] ?? null;
}

async function getDestination(city, countryId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT ${DESTINATION_FIELDS}
     FROM Destination d
     JOIN Country c ON c.country_id = d.country_id
     WHERE d.city = ? AND d.country_id = ?
     LIMIT 1`,
    [city, countryId]
  );
  return rows[0] ?? null;
}

async function upsertDestination(place, dbPool = pool) {
  const country = await findCountryByCode(place.countryCode, dbPool);
  if (!country) return null;

  const city = truncate(place.name.trim(), 100);
  const locationName = truncate(place.displayName, 100);
  await dbPool.execute(
    `INSERT INTO Destination (country_id, city, location_name, latitude, longitude)
     VALUES (?, ?, ?, ?, ?)
     AS new
     ON DUPLICATE KEY UPDATE
       latitude = new.latitude,
       longitude = new.longitude`,
    [country.countryId, city, locationName, place.latitude, place.longitude]
  );
  return getDestination(city, country.countryId, dbPool);
}

module.exports = { findCountryByCode, getDestination, upsertDestination };
