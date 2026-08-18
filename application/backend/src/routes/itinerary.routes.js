const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const itineraryService = require("../services/itinerary.service");
const { parsePositiveInt, parseItineraryItemFields } = require("../utils/validators");
const AppError = require("../utils/AppError");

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

router.post("/bulk", async (req, res, next) => {
  try {
    if (!Array.isArray(req.body?.items) || req.body.items.length < 1 || req.body.items.length > 100) {
      throw new (require("../utils/AppError"))(400, "items must be an array containing 1 to 100 entries");
    }
    const items = req.body.items.map((item) => parseItineraryItemFields(item));
    const created = await itineraryService.createMany(req.tripId, items);
    res.status(201).json(created);
  } catch (err) { next(err); }
});

router.post("/travel-segments", async (req, res, next) => {
  try {
    const fromItemId = parsePositiveInt(req.body?.fromItemId, "fromItemId");
    const toItemId = parsePositiveInt(req.body?.toItemId, "toItemId");
    const mode = req.body?.mode;
    if (!Object.hasOwn(itineraryService.TRANSPORT_SPEED_KMH, mode)) {
      throw new AppError(400, `mode must be one of: ${Object.keys(itineraryService.TRANSPORT_SPEED_KMH).join(", ")}`);
    }
    const created = await itineraryService.createTravelSegment(req.tripId, fromItemId, toItemId, mode);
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
