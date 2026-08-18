const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");

async function getByTripId(tripId) {
  const [rows] = await pool.execute(
    `SELECT group_trip_id AS groupTripId, trip_id AS tripId, group_name AS groupName
     FROM GroupTrip WHERE trip_id = ?`,
    [tripId]
  );
  return rows[0] || null;
}

async function assertExists(tripId) {
  const group = await getByTripId(tripId);
  if (!group) {
    throw new AppError(404, "This trip does not have a group yet");
  }
  return group;
}

async function listMembers(groupTripId) {
  const [rows] = await pool.execute(
    `SELECT gt.group_traveler_id AS groupTravelerId, gt.group_trip_id AS groupTripId,
            gt.traveler_id AS travelerId, gt.role, gt.joined_at AS joinedAt,
            gt.itinerary_approved_at AS itineraryApprovedAt,
            t.display_name AS name, t.username
     FROM GroupTraveler gt
     JOIN Traveler t ON t.traveler_id = gt.traveler_id
     WHERE gt.group_trip_id = ?
     ORDER BY FIELD(gt.role, 'Coordinator', 'Member'), gt.joined_at ASC`,
    [groupTripId]
  );
  return rows;
}

async function getDetail(tripId) {
  const group = await assertExists(tripId);
  const members = await listMembers(group.groupTripId);
  const approvedCount = members.filter((member) => member.itineraryApprovedAt != null).length;
  return {
    ...group,
    members,
    consensus: {
      memberCount: members.length,
      approvedCount,
      isApproved: members.length > 0 && approvedCount === members.length,
    },
  };
}

async function assertMember(tripId, travelerId) {
  const group = await assertExists(tripId);
  const [rows] = await pool.execute(
    `SELECT group_traveler_id AS groupTravelerId
     FROM GroupTraveler
     WHERE group_trip_id = ? AND traveler_id = ?`,
    [group.groupTripId, travelerId]
  );
  if (!rows[0]) throw new AppError(404, "Group trip not found");
  return group;
}

async function getDetailForTraveler(tripId, travelerId) {
  await assertMember(tripId, travelerId);
  return getDetail(tripId);
}

async function setApproval(tripId, travelerId, approved) {
  const group = await assertMember(tripId, travelerId);
  await pool.execute(
    `UPDATE GroupTraveler
     SET itinerary_approved_at = ${approved ? "NOW()" : "NULL"}
     WHERE group_trip_id = ? AND traveler_id = ?`,
    [group.groupTripId, travelerId]
  );
  return getDetail(tripId);
}

async function assertConsensus(tripId, dbPool = pool) {
  const [rows] = await dbPool.execute(
    `SELECT COUNT(*) AS memberCount,
            SUM(itinerary_approved_at IS NOT NULL) AS approvedCount
     FROM GroupTraveler gt
     JOIN GroupTrip g ON g.group_trip_id = gt.group_trip_id
     WHERE g.trip_id = ?`,
    [tripId]
  );
  const memberCount = Number(rows[0]?.memberCount || 0);
  const approvedCount = Number(rows[0]?.approvedCount || 0);
  if (memberCount > 0 && approvedCount !== memberCount) {
    throw new AppError(409, "Every group member must approve the itinerary before the trip can advance");
  }
  return true;
}

// Creates the group and adds the creator (trip owner) as Coordinator, in one transaction.
async function create(tripId, groupName, creatorTravelerId) {
  const conn = await pool.getConnection();
  let groupTripId;
  try {
    await conn.beginTransaction();

    const [result] = await conn.execute(`INSERT INTO GroupTrip (trip_id, group_name) VALUES (?, ?)`, [
      tripId,
      groupName,
    ]);
    groupTripId = result.insertId;

    await conn.execute(
      `INSERT INTO GroupTraveler (group_trip_id, traveler_id, role) VALUES (?, ?, 'Coordinator')`,
      [groupTripId, creatorTravelerId]
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err && err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "This trip already has a group");
    }
    throw mapDbError(err);
  } finally {
    conn.release();
  }
  return getDetail(tripId);
}

async function update(tripId, groupName) {
  const group = await assertExists(tripId);
  await pool.execute(`UPDATE GroupTrip SET group_name = ? WHERE group_trip_id = ?`, [
    groupName,
    group.groupTripId,
  ]);
  return getDetail(tripId);
}

async function remove(tripId) {
  await assertExists(tripId);
  await pool.execute(`DELETE FROM GroupTrip WHERE trip_id = ?`, [tripId]);
}

module.exports = {
  getByTripId,
  assertExists,
  assertMember,
  assertConsensus,
  listMembers,
  getDetail,
  getDetailForTraveler,
  setApproval,
  create,
  update,
  remove,
};
