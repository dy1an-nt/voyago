const express = require("express");
const destinationService = require("../services/destination.service");
const AppError = require("../utils/AppError");

const router = express.Router();

router.get("/search", async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q) {
      throw new AppError(400, "q query parameter is required");
    }

    const results = await destinationService.search(q);
    res.json({ query: q, results });
  } catch (err) {
    next(err);
  }
});

router.get("/popular", async (req, res, next) => {
  try {
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : undefined;

    const results = await destinationService.getPopular(limit);
    res.json({ results });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
