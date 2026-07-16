const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const tripService = require("../services/trip.service");
const AppError = require("../utils/AppError");
const {
  isNonEmptyString,
  isValidDate,
  parsePositiveInt,
  parseItineraryItemFields,
} = require("../utils/validators");

const router = express.Router();

// FR 19.1-19.2: a Trip is only created together with at least one
// Destination and one ItineraryItem (inserted transactionally in the service).
router.post("/", requireAuth, async (req, res, next) => {
  try {
    const { name, description, startDate, endDate, destinationId, itineraryItems } = req.body ?? {};

    if (!isNonEmptyString(name)) {
      throw new AppError(400, "name is required");
    }
    if (!isValidDate(startDate)) {
      throw new AppError(400, "startDate must be in YYYY-MM-DD format");
    }
    if (!isValidDate(endDate)) {
      throw new AppError(400, "endDate must be in YYYY-MM-DD format");
    }
    const parsedDestinationId = parsePositiveInt(destinationId, "destinationId");
    if (!Array.isArray(itineraryItems) || itineraryItems.length === 0) {
      throw new AppError(400, "itineraryItems must be a non-empty array");
    }
    const parsedItems = itineraryItems.map((item) => parseItineraryItemFields(item));

    const trip = await tripService.create(req.traveler.travelerId, {
      name: name.trim(),
      description: isNonEmptyString(description) ? description.trim() : null,
      startDate: startDate ?? null,
      endDate: endDate ?? null,
      destinationId: parsedDestinationId,
      itineraryItems: parsedItems,
    });

    res.status(201).json(trip);
  } catch (err) {
    next(err);
  }
});

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const trips = await tripService.listForTraveler(req.traveler.travelerId);
    res.json(trips);
  } catch (err) {
    next(err);
  }
});

router.get("/:tripId", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    const trip = await tripService.getDetail(req.traveler.travelerId, req.tripId);
    res.json(trip);
  } catch (err) {
    next(err);
  }
});

router.patch("/:tripId", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    const { name, description, startDate, endDate, notes } = req.body ?? {};
    const patch = {};

    if (name !== undefined) {
      if (!isNonEmptyString(name)) {
        throw new AppError(400, "name must be a non-empty string");
      }
      patch.name = name.trim();
    }
    if (description !== undefined) {
      patch.description = isNonEmptyString(description) ? description.trim() : null;
    }
    if (startDate !== undefined) {
      if (!isValidDate(startDate)) {
        throw new AppError(400, "startDate must be in YYYY-MM-DD format");
      }
      patch.startDate = startDate ?? null;
    }
    if (endDate !== undefined) {
      if (!isValidDate(endDate)) {
        throw new AppError(400, "endDate must be in YYYY-MM-DD format");
      }
      patch.endDate = endDate ?? null;
    }
    if (notes !== undefined) {
      patch.notes = isNonEmptyString(notes) ? notes.trim() : null;
    }

    const trip = await tripService.update(req.traveler.travelerId, req.tripId, patch);
    res.json(trip);
  } catch (err) {
    next(err);
  }
});

// FR 21.2-21.4: advance the trip through its lifecycle
router.patch("/:tripId/status", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    const statusId = parsePositiveInt(req.body?.statusId, "statusId");
    const trip = await tripService.updateStatus(req.traveler.travelerId, req.tripId, statusId);
    res.json(trip);
  } catch (err) {
    next(err);
  }
});

router.delete("/:tripId", requireAuth, requireTripOwnership, async (req, res, next) => {
  try {
    await tripService.remove(req.traveler.travelerId, req.tripId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
