const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const groupService = require("../services/group.service");
const { isNonEmptyString } = require("../utils/validators");
const AppError = require("../utils/AppError");

// Mounted at /api/trips/:tripId/group — mergeParams exposes :tripId here
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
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
    const group = await groupService.getDetail(req.tripId);
    res.json(group);
  } catch (err) {
    next(err);
  }
});

router.patch("/", async (req, res, next) => {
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

router.delete("/", async (req, res, next) => {
  try {
    await groupService.remove(req.tripId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
