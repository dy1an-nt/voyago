const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const budgetService = require("../services/budget.service");
const { parseBudgetFields } = require("../utils/validators");

// Mounted at /api/trips/:tripId/budget — mergeParams exposes :tripId here
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
  try {
    const fields = parseBudgetFields(req.body);
    const budget = await budgetService.create(req.tripId, fields);
    res.status(201).json(budget);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const budget = await budgetService.getDetail(req.tripId);
    res.json(budget);
  } catch (err) {
    next(err);
  }
});

router.patch("/", async (req, res, next) => {
  try {
    const patch = parseBudgetFields(req.body, { partial: true });
    const budget = await budgetService.update(req.tripId, patch);
    res.json(budget);
  } catch (err) {
    next(err);
  }
});

router.delete("/", async (req, res, next) => {
  try {
    await budgetService.remove(req.tripId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
