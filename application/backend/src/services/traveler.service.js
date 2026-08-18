const pool = require("../db/pool");
const AppError = require("../utils/AppError");

const COLUMN_MAP = {
  name: "display_name",
  email: "email",
  homeCountryId: "home_country_id",
  homeCurrencyCode: "home_currency_code",
};

async function getById(travelerId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT t.traveler_id AS travelerId, t.display_name AS name, t.created_at AS createdAt,
            t.email, t.username, t.home_country_id AS homeCountryId,
            t.home_currency_code AS homeCurrencyCode,
            c.name AS homeCountryName,
            p.profile_id AS profileId, p.profile_picture AS profilePicture
     FROM Traveler t
     LEFT JOIN Country c ON c.country_id = t.home_country_id
     LEFT JOIN Profile p ON p.traveler_id = t.traveler_id
     WHERE t.traveler_id = ?`,
    [travelerId]
  );
  return rows[0] || null;
}

async function assertCountryExists(homeCountryId, dbPool) {
  if (homeCountryId === null || homeCountryId === undefined) return;
  const [rows] = await dbPool.execute(
    "SELECT country_id FROM Country WHERE country_id = ?",
    [homeCountryId]
  );
  if (rows.length === 0) {
    throw new AppError(400, "homeCountryId does not reference a known country");
  }
}

async function assertCurrencyExists(homeCurrencyCode, dbPool) {
  if (homeCurrencyCode === null || homeCurrencyCode === undefined) return;
  const [rows] = await dbPool.execute(
    "SELECT currency_code FROM Currency WHERE currency_code = ?",
    [homeCurrencyCode]
  );
  if (rows.length === 0) {
    throw new AppError(400, "homeCurrencyCode does not reference a known currency");
  }
}

async function update(travelerId, patch, dbPool = pool) {
  const fields = Object.keys(patch).filter((key) => COLUMN_MAP[key]);
  if (fields.length === 0) {
    throw new AppError(400, "No editable profile fields provided");
  }

  const existing = await getById(travelerId, dbPool);
  if (!existing) {
    throw new AppError(404, "Traveler not found");
  }

  await Promise.all([
    fields.includes("homeCountryId")
      ? assertCountryExists(patch.homeCountryId, dbPool)
      : undefined,
    fields.includes("homeCurrencyCode")
      ? assertCurrencyExists(patch.homeCurrencyCode, dbPool)
      : undefined,
  ]);

  const setClause = fields.map((key) => `${COLUMN_MAP[key]} = ?`).join(", ");
  const values = fields.map((key) => patch[key]);
  try {
    await dbPool.execute(
      `UPDATE Traveler SET ${setClause} WHERE traveler_id = ?`,
      [...values, travelerId]
    );
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY" && fields.includes("email")) {
      throw new AppError(409, "Email is already in use");
    }
    throw err;
  }

  return getById(travelerId, dbPool);
}

module.exports = { getById, update };
