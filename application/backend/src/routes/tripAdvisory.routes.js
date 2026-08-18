const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const tripAdvisoryService = require("../services/tripAdvisory.service");
const AppError = require("../utils/AppError");

const router = express.Router({ mergeParams: true });
router.get("/", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    res.json(await tripAdvisoryService.getForTrip(req.tripId, req.trip, {
      travelerId: req.traveler.travelerId,
    }));
  } catch (error) { next(error); }
});

router.patch("/warnings/:warningKey", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    const key = String(req.params.warningKey || "");
    if (!/^[a-f0-9]{64}$/.test(key)) throw new AppError(400, "warningKey must be a SHA-256 identifier");
    if (!["Ignored", "Resolved"].includes(req.body?.status)) {
      throw new AppError(400, "status must be Ignored or Resolved");
    }
    res.json(await tripAdvisoryService.setWarningStatus(
      req.tripId,
      req.traveler.travelerId,
      key,
      req.body.status,
      req.trip
    ));
  } catch (error) { next(error); }
});
module.exports = router;
