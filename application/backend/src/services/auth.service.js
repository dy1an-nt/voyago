const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const { signToken } = require("../utils/jwt");

const SALT_ROUNDS = 10;

async function register({ name, email, username, password }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Account credentials live on Traveler; `password` holds the bcrypt hash.
    const [travelerResult] = await connection.execute(
      "INSERT INTO Traveler (display_name, email, username, password) VALUES (?, ?, ?, ?)",
      [name, email, username, passwordHash]
    );
    const travelerId = travelerResult.insertId;

    // Profile is now mandatory 1:1 with Traveler (schema comment: "exactly 1"),
    // linked only via Profile.traveler_id - Traveler no longer has a profile_id FK.
    const [profileResult] = await connection.execute(
      "INSERT INTO Profile (traveler_id) VALUES (?)",
      [travelerId]
    );

    await connection.commit();

    const token = signToken({ travelerId, profileId: profileResult.insertId });
    return {
      token,
      traveler: { travelerId, name, email, username },
    };
  } catch (err) {
    await connection.rollback();
    if (err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Email or username is already in use");
    }
    throw err;
  } finally {
    connection.release();
  }
}

async function login({ email, password }) {
  const [rows] = await pool.execute(
    `SELECT t.traveler_id, t.display_name, t.email, t.username, t.password, p.profile_id
     FROM Traveler t
     JOIN Profile p ON p.traveler_id = t.traveler_id
     WHERE t.email = ?`,
    [email]
  );

  const traveler = rows[0];
  if (!traveler) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(password, traveler.password);
  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = signToken({ travelerId: traveler.traveler_id, profileId: traveler.profile_id });
  return {
    token,
    traveler: {
      travelerId: traveler.traveler_id,
      name: traveler.display_name,
      email: traveler.email,
      username: traveler.username,
    },
  };
}

module.exports = { register, login };
