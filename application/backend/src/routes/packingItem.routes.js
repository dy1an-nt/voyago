const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const packingItemService = require("../services/packingItem.service");
const { parsePositiveInt, parsePackingItemFields } = require("../utils/validators");

// Mounted at /api/trips/:tripId/packing-items.
const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireTripOwnership);

router.get("/", async (req, res, next) => {
  try {
    const items = await packingItemService.listForTrip(req.tripId);
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const fields = parsePackingItemFields(req.body);
    const item = await packingItemService.create(req.tripId, fields);
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

router.patch("/:packingItemId", async (req, res, next) => {
  try {
    const packingItemId = parsePositiveInt(req.params.packingItemId, "packingItemId");
    const patch = parsePackingItemFields(req.body, { partial: true });
    const item = await packingItemService.update(req.tripId, packingItemId, patch);
    res.json(item);
  } catch (err) {
    next(err);
  }
});

router.delete("/:packingItemId", async (req, res, next) => {
  try {
    const packingItemId = parsePositiveInt(req.params.packingItemId, "packingItemId");
    await packingItemService.remove(req.tripId, packingItemId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
