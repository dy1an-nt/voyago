const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const tripInterestService = require("../services/tripInterest.service");
const { parsePositiveInt, isNonEmptyString } = require("../utils/validators");
const AppError = require("../utils/AppError");

// Mounted at /api/trips/:tripId/interests
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
  try {
    const { keyword } = req.body ?? {};
    if (!isNonEmptyString(keyword)) {
      throw new AppError(400, "keyword is required");
    }
    const interests = await tripInterestService.add(req.tripId, keyword.trim());
    res.status(201).json(interests);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const interests = await tripInterestService.listForTrip(req.tripId);
    res.json(interests);
  } catch (err) {
    next(err);
  }
});

router.delete("/:interestId", async (req, res, next) => {
  try {
    const interestId = parsePositiveInt(req.params.interestId, "interestId");
    await tripInterestService.remove(req.tripId, interestId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
