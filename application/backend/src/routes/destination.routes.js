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

module.exports = router;
