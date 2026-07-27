const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const recommendationService = require("../services/recommendation.service");
const AppError = require("../utils/AppError");

// Mounted at /api/trips/:tripId/recommendations
const router = express.Router({ mergeParams: true });

router.post("/", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    const result = await recommendationService.getRecommendations(req.tripId, req.trip);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/replacements", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    const dayNumber = Number(req.body?.dayNumber);
    const period = ["Morning", "Afternoon", "Evening"].find((value) => value.toLowerCase() === String(req.body?.period).toLowerCase());
    const type = String(req.body?.type).toLowerCase();
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || !period || !["activity", "meal"].includes(type)) {
      throw new AppError(400, "dayNumber, period, and an activity or meal type are required");
    }
    const exclude = Array.isArray(req.body?.exclude) ? req.body.exclude.map(String).slice(0, 30) : [];
    res.json(await recommendationService.getReplacementCandidates(req.tripId, req.trip, { dayNumber, period, type }, exclude));
  } catch (err) { next(err); }
});

module.exports = router;
