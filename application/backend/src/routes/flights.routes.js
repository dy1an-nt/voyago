const express = require("express");
const AppError = require("../utils/AppError");
const flightsService = require("../services/flights.service");

const router = express.Router();

router.get("/airports", async (req, res, next) => {
  try {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!query) {
      throw new AppError(400, "q query parameter is required");
    }

    const results = await flightsService.searchAirports(query);
    res.json({ query, results });
  } catch (err) {
    next(err);
  }
});

router.get("/search", async (req, res, next) => {
  try {
    const { fromEntityId, toEntityId, departDate } = req.query;
    if (!fromEntityId || !toEntityId || !departDate) {
      throw new AppError(400, "fromEntityId, toEntityId, and departDate are required");
    }

    const result = await flightsService.searchFlights({
      fromEntityId,
      toEntityId,
      departDate,
      adults: req.query.adults,
      children: req.query.children,
      infants: req.query.infants,
      cabinClass: req.query.cabinClass,
      currency: req.query.currency,
      market: req.query.market,
      locale: req.query.locale,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Follow-up round trip for when /search comes back with status "incomplete"
// after its internal poll budget is exhausted.
router.get("/search/poll", async (req, res, next) => {
  try {
    const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId.trim() : "";
    if (!sessionId) {
      throw new AppError(400, "sessionId query parameter is required");
    }

    const result = await flightsService.pollSearch({
      sessionId,
      currency: req.query.currency,
      market: req.query.market,
      locale: req.query.locale,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get("/round-trip", async (req, res, next) => {
  try {
    const origin = typeof req.query.origin === "string" ? req.query.origin.trim() : "";
    const destination = typeof req.query.destination === "string" ? req.query.destination.trim() : "";
    const departDate = typeof req.query.departDate === "string" ? req.query.departDate.trim() : "";
    const returnDate = typeof req.query.returnDate === "string" ? req.query.returnDate.trim() : "";
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!origin || !destination || !datePattern.test(departDate) || !datePattern.test(returnDate)) {
      throw new AppError(400, "origin, destination, departDate, and returnDate are required");
    }
    if (returnDate < departDate) {
      throw new AppError(400, "returnDate must be on or after departDate");
    }
    const adults = Number.parseInt(req.query.adults, 10);
    if (req.query.adults !== undefined && (!Number.isInteger(adults) || adults < 1 || adults > 9)) {
      throw new AppError(400, "adults must be an integer from 1 to 9");
    }

    const result = await flightsService.recommendRoundTrip({
      origin,
      destination,
      departDate,
      returnDate,
      adults: Number.isInteger(adults) ? adults : 1,
      children: req.query.children,
      infants: req.query.infants,
      cabinClass: req.query.cabinClass,
      currency: req.query.currency,
      market: req.query.market,
      locale: req.query.locale,
    });
    res.json({ result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
