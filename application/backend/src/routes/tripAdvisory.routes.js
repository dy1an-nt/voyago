const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const tripAdvisoryService = require("../services/tripAdvisory.service");

const router = express.Router({ mergeParams: true });
router.get("/", requireAuth, requireTripOwnership, async (req, res, next) => {
  try { res.json(await tripAdvisoryService.getForTrip(req.tripId, req.trip)); } catch (error) { next(error); }
});
module.exports = router;
