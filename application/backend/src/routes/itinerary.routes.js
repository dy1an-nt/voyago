const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const itineraryService = require("../services/itinerary.service");
const { parsePositiveInt, parseItineraryItemFields } = require("../utils/validators");

// Mounted at /api/trips/:tripId/itinerary — mergeParams exposes :tripId here
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
  try {
    const item = parseItineraryItemFields(req.body);
    const created = await itineraryService.create(req.tripId, item);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const items = await itineraryService.listForTrip(req.tripId);
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.patch("/:itemId", async (req, res, next) => {
  try {
    const itemId = parsePositiveInt(req.params.itemId, "itemId");
    const patch = parseItineraryItemFields(req.body, { partial: true });
    const updated = await itineraryService.update(req.tripId, itemId, patch);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete("/:itemId", async (req, res, next) => {
  try {
    const itemId = parsePositiveInt(req.params.itemId, "itemId");
    await itineraryService.remove(req.tripId, itemId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
