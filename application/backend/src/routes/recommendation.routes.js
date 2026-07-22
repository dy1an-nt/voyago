const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const recommendationService = require("../services/recommendation.service");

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

module.exports = router;
