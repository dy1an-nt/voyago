const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const travelerHealthRequirementService = require("../services/travelerHealthRequirement.service");
const { parsePositiveInt } = require("../utils/validators");
const AppError = require("../utils/AppError");

// Mounted at /api/trips/:tripId/health-requirements.
const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireTripOwnership);

router.get("/", async (req, res, next) => {
  try {
    const result = await travelerHealthRequirementService.listForTrip(
      req.traveler.travelerId,
      req.tripId,
      { tripName: req.trip.name }
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.patch("/:healthRequirementId", async (req, res, next) => {
  try {
    const healthRequirementId = parsePositiveInt(
      req.params.healthRequirementId,
      "healthRequirementId"
    );
    if (typeof req.body?.isCompleted !== "boolean") {
      throw new AppError(400, "isCompleted must be a boolean");
    }
    const requirement = await travelerHealthRequirementService.setCompleted(
      req.traveler.travelerId,
      req.tripId,
      healthRequirementId,
      req.body.isCompleted,
      { tripName: req.trip.name }
    );
    res.json(requirement);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
