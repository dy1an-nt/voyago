const express = require("express");
const destinationService = require("../services/destination.service");
const AppError = require("../utils/AppError");

const router = express.Router();

router.get("/search/live", async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q) {
      throw new AppError(400, "q query parameter is required");
    }
    if (q.length > 200) {
      throw new AppError(400, "q query parameter must be 200 characters or fewer");
    }
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 10) : 5;

    const { results, source } = await destinationService.searchLive(q, { limit });
    res.json({ query: q, results, source });
  } catch (err) {
    next(err);
  }
});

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

router.get("/summary", async (req, res, next) => {
  try {
    const name = typeof req.query.name === "string" ? req.query.name.trim() : "";
    if (!name) {
      throw new AppError(400, "name query parameter is required");
    }

    const result = await destinationService.getSummaryByName(name);
    if (!result) {
      throw new AppError(404, "Destination not found");
    }

    res.json({ result });
  } catch (err) {
    next(err);
  }
});

router.get("/readiness", async (req, res, next) => {
  try {
    const name = typeof req.query.name === "string" ? req.query.name.trim() : "";
    if (!name) {
      throw new AppError(400, "name query parameter is required");
    }

    const homeCurrencyCode =
      typeof req.query.homeCurrency === "string" && req.query.homeCurrency.trim()
        ? req.query.homeCurrency.trim().toUpperCase()
        : undefined;

    const result = await destinationService.getReadinessByName(name, { homeCurrencyCode });
    if (!result) {
      throw new AppError(404, "Destination not found");
    }

    res.json({ result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
