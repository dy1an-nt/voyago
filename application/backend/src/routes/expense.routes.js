const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const expenseService = require("../services/expense.service");
const { parsePositiveInt, parseExpenseFields } = require("../utils/validators");

// Mounted at /api/trips/:tripId/expenses — mergeParams exposes :tripId here
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
  try {
    const fields = parseExpenseFields(req.body);
    const expense = await expenseService.create(req.tripId, fields);
    res.status(201).json(expense);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const expenses = await expenseService.listForTrip(req.tripId);
    res.json(expenses);
  } catch (err) {
    next(err);
  }
});

router.patch("/:expenseId", async (req, res, next) => {
  try {
    const expenseId = parsePositiveInt(req.params.expenseId, "expenseId");
    const patch = parseExpenseFields(req.body, { partial: true });
    const expense = await expenseService.update(req.tripId, expenseId, patch);
    res.json(expense);
  } catch (err) {
    next(err);
  }
});

router.delete("/:expenseId", async (req, res, next) => {
  try {
    const expenseId = parsePositiveInt(req.params.expenseId, "expenseId");
    await expenseService.remove(req.tripId, expenseId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
