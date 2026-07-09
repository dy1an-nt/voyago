const express = require("express");
const requireAuth = require("../middleware/auth");
const tripService = require("../services/trip.service");
const AppError = require("../utils/AppError");

const router = express.Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidDate(value) {
  return value === undefined || value === null || (typeof value === "string" && DATE_RE.test(value));
}

router.post("/", requireAuth, async (req, res, next) => {
  try {
    const { name, description, startDate, endDate, interestKeywords, travelerCount } = req.body ?? {};

    if (!isNonEmptyString(name)) {
      throw new AppError(400, "name is required");
    }
    if (!isValidDate(startDate)) {
      throw new AppError(400, "startDate must be in YYYY-MM-DD format");
    }
    if (!isValidDate(endDate)) {
      throw new AppError(400, "endDate must be in YYYY-MM-DD format");
    }
    if (travelerCount !== undefined && travelerCount !== null && !Number.isInteger(travelerCount)) {
      throw new AppError(400, "travelerCount must be an integer");
    }

    const trip = await tripService.create(req.traveler.travelerId, {
      name: name.trim(),
      description: isNonEmptyString(description) ? description.trim() : null,
      startDate: startDate ?? null,
      endDate: endDate ?? null,
      interestKeywords: isNonEmptyString(interestKeywords) ? interestKeywords.trim() : null,
      travelerCount: travelerCount ?? null,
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

module.exports = router;
