const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const tripDestinationService = require("../services/tripDestination.service");
const { parsePositiveInt } = require("../utils/validators");

// Mounted at /api/trips/:tripId/destinations
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
  try {
    const { destinationId, isPrimary } = req.body ?? {};
    const id = parsePositiveInt(destinationId, "destinationId");
    const destinations = await tripDestinationService.add(req.tripId, id, Boolean(isPrimary));
    res.status(201).json(destinations);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const destinations = await tripDestinationService.listForTrip(req.tripId);
    res.json(destinations);
  } catch (err) {
    next(err);
  }
});

router.delete("/:destinationId", async (req, res, next) => {
  try {
    const destinationId = parsePositiveInt(req.params.destinationId, "destinationId");
    await tripDestinationService.remove(req.tripId, destinationId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
