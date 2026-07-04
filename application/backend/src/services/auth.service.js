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

    const [travelerResult] = await connection.execute(
      "INSERT INTO Traveler (name) VALUES (?)",
      [name]
    );
    const travelerId = travelerResult.insertId;

    const [profileResult] = await connection.execute(
      "INSERT INTO Profile (traveler_id, email, username, password_hash) VALUES (?, ?, ?, ?)",
      [travelerId, email, username, passwordHash]
    );

    // Traveler.profile_id is the "has an account" link (nullable - a
    // Traveler can exist without ever signing up); set it now that this one has.
    await connection.execute(
      "UPDATE Traveler SET profile_id = ? WHERE traveler_id = ?",
      [profileResult.insertId, travelerId]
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
    `SELECT t.traveler_id, t.name, p.profile_id, p.email, p.username, p.password_hash
     FROM Profile p
     JOIN Traveler t ON t.traveler_id = p.traveler_id
     WHERE p.email = ?`,
    [email]
  );

  const profile = rows[0];
  if (!profile) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await bcrypt.compare(password, profile.password_hash);
  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = signToken({ travelerId: profile.traveler_id, profileId: profile.profile_id });
  return {
    token,
    traveler: {
      travelerId: profile.traveler_id,
      name: profile.name,
      email: profile.email,
      username: profile.username,
    },
  };
}

module.exports = { register, login };
