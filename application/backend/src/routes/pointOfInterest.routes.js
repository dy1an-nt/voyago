const express = require("express");
const pointOfInterestService = require("../services/pointOfInterest.service");
const AppError = require("../utils/AppError");
const { parsePositiveInt } = require("../utils/validators");

const router = express.Router({ mergeParams: true });
const TYPES = Object.keys(pointOfInterestService.CATEGORY_FILTERS);

function parseType(value) {
  const type = typeof value === "string" && value ? value : "All";
  if (!TYPES.includes(type)) throw new AppError(400, `type must be one of: ${TYPES.join(", ")}`);
  return type;
}

router.get("/", async (req, res, next) => {
  try {
    const destinationId = parsePositiveInt(req.params.destinationId, "destinationId");
    const type = parseType(req.query.type);
    const results = await pointOfInterestService.listForDestination(destinationId, type);
    res.json({ results, source: "cache" });
  } catch (err) {
    next(err);
  }
});

router.get("/live", async (req, res, next) => {
  try {
    const destinationId = parsePositiveInt(req.params.destinationId, "destinationId");
    const type = parseType(req.query.type);
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 30) : 20;
    const result = await pointOfInterestService.refresh(destinationId, type, limit);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
