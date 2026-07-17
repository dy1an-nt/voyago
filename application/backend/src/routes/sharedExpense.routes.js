const express = require("express");
const requireAuth = require("../middleware/auth");
const requireTripOwnership = require("../middleware/tripOwnership");
const sharedExpenseService = require("../services/sharedExpense.service");
const { parsePositiveInt, parseSharedExpenseFields } = require("../utils/validators");

// Mounted at /api/trips/:tripId/expenses/:expenseId/shares — mergeParams
// exposes :tripId and :expenseId here
const router = express.Router({ mergeParams: true });

router.use(requireAuth, requireTripOwnership);

router.post("/", async (req, res, next) => {
  try {
    const expenseId = parsePositiveInt(req.params.expenseId, "expenseId");
    const fields = parseSharedExpenseFields(req.body);
    const share = await sharedExpenseService.create(req.tripId, expenseId, fields);
    res.status(201).json(share);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const expenseId = parsePositiveInt(req.params.expenseId, "expenseId");
    const shares = await sharedExpenseService.listForExpense(req.tripId, expenseId);
    res.json(shares);
  } catch (err) {
    next(err);
  }
});

router.patch("/:sharedExpenseId", async (req, res, next) => {
  try {
    const expenseId = parsePositiveInt(req.params.expenseId, "expenseId");
    const sharedExpenseId = parsePositiveInt(req.params.sharedExpenseId, "sharedExpenseId");
    const patch = parseSharedExpenseFields(req.body, { partial: true });
    const share = await sharedExpenseService.update(req.tripId, expenseId, sharedExpenseId, patch);
    res.json(share);
  } catch (err) {
    next(err);
  }
});

router.delete("/:sharedExpenseId", async (req, res, next) => {
  try {
    const expenseId = parsePositiveInt(req.params.expenseId, "expenseId");
    const sharedExpenseId = parsePositiveInt(req.params.sharedExpenseId, "sharedExpenseId");
    await sharedExpenseService.remove(req.tripId, expenseId, sharedExpenseId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
