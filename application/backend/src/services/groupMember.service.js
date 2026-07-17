const pool = require("../db/pool");
const AppError = require("../utils/AppError");
const mapDbError = require("../utils/dbErrors");
const groupService = require("./group.service");

async function add(tripId, travelerId, role) {
  const group = await groupService.assertExists(tripId);
  try {
    await pool.execute(
      `INSERT INTO GroupTraveler (group_trip_id, traveler_id, role) VALUES (?, ?, ?)`,
      [group.groupTripId, travelerId, role]
    );
  } catch (err) {
    if (err && err.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Traveler is already a member of this group");
    }
    throw mapDbError(err);
  }
  return groupService.listMembers(group.groupTripId);
}

async function update(tripId, groupTravelerId, role) {
  const group = await groupService.assertExists(tripId);
  const [result] = await pool.execute(
    `UPDATE GroupTraveler SET role = ? WHERE group_traveler_id = ? AND group_trip_id = ?`,
    [role, groupTravelerId, group.groupTripId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Member not found in this group");
  }
  return groupService.listMembers(group.groupTripId);
}

async function remove(tripId, groupTravelerId) {
  const group = await groupService.assertExists(tripId);
  const [result] = await pool.execute(
    `DELETE FROM GroupTraveler WHERE group_traveler_id = ? AND group_trip_id = ?`,
    [groupTravelerId, group.groupTripId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, "Member not found in this group");
  }
}

module.exports = { add, update, remove };
