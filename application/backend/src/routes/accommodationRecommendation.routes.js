const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const accommodationRecommendationService = require("../services/accommodationRecommendation.service");

const router = express.Router({ mergeParams: true });

router.get("/", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    res.json(await accommodationRecommendationService.getForTrip(req.tripId, req.trip, { travelers: req.query.travelers }));
  } catch (error) {
    next(error);
  }
});

module.exports = router;
