const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const groupService = require("../services/group.service");
const groupMemberService = require("../services/groupMember.service");
const { parsePositiveInt, GROUP_TRAVELER_ROLES } = require("../utils/validators");
const AppError = require("../utils/AppError");

// Mounted at /api/trips/:tripId/group/members — mergeParams exposes :tripId here
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
  try {
    const { travelerId, role } = req.body ?? {};
    const id = parsePositiveInt(travelerId, "travelerId");
    const memberRole = role ?? "Member";
    if (!GROUP_TRAVELER_ROLES.includes(memberRole)) {
      throw new AppError(400, `role must be one of: ${GROUP_TRAVELER_ROLES.join(", ")}`);
    }
    const members = await groupMemberService.add(req.tripId, id, memberRole);
    res.status(201).json(members);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const group = await groupService.assertExists(req.tripId);
    const members = await groupService.listMembers(group.groupTripId);
    res.json(members);
  } catch (err) {
    next(err);
  }
});

router.patch("/:groupTravelerId", async (req, res, next) => {
  try {
    const groupTravelerId = parsePositiveInt(req.params.groupTravelerId, "groupTravelerId");
    const { role } = req.body ?? {};
    if (!GROUP_TRAVELER_ROLES.includes(role)) {
      throw new AppError(400, `role must be one of: ${GROUP_TRAVELER_ROLES.join(", ")}`);
    }
    const members = await groupMemberService.update(req.tripId, groupTravelerId, role);
    res.json(members);
  } catch (err) {
    next(err);
  }
});

router.delete("/:groupTravelerId", async (req, res, next) => {
  try {
    const groupTravelerId = parsePositiveInt(req.params.groupTravelerId, "groupTravelerId");
    await groupMemberService.remove(req.tripId, groupTravelerId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
