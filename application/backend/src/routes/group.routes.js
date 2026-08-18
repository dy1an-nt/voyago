const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const groupService = require("../services/group.service");
const { isNonEmptyString } = require("../utils/validators");
const { parsePositiveInt } = require("../utils/validators");
const AppError = require("../utils/AppError");

// Mounted at /api/trips/:tripId/group — mergeParams exposes :tripId here
const router = express.Router({ mergeParams: true });

router.use(requireAuth);

router.post("/", requireTripOwnership, async (req, res, next) => {
  try {
    const { groupName } = req.body ?? {};
    if (!isNonEmptyString(groupName)) {
      throw new AppError(400, "groupName is required");
    }
    const group = await groupService.create(req.tripId, groupName.trim(), req.traveler.travelerId);
    res.status(201).json(group);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const tripId = parsePositiveInt(req.params.tripId, "tripId");
    const group = await groupService.getDetailForTraveler(tripId, req.traveler.travelerId);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

router.patch("/approval", async (req, res, next) => {
  try {
    if (typeof req.body?.approved !== "boolean") {
      throw new AppError(400, "approved must be a boolean");
    }
    const tripId = parsePositiveInt(req.params.tripId, "tripId");
    const group = await groupService.setApproval(tripId, req.traveler.travelerId, req.body.approved);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

router.patch("/", requireTripOwnership, async (req, res, next) => {
  try {
    const { groupName } = req.body ?? {};
    if (!isNonEmptyString(groupName)) {
      throw new AppError(400, "groupName is required");
    }
    const group = await groupService.update(req.tripId, groupName.trim());
    res.json(group);
  } catch (err) {
    next(err);
  }
});

router.delete("/", requireTripOwnership, async (req, res, next) => {
  try {
    await groupService.remove(req.tripId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
