const express = require("express");
const requireAuth = require("../middleware/auth");
const travelerService = require("../services/traveler.service");
const AppError = require("../utils/AppError");

const router = express.Router();

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const traveler = await travelerService.getById(req.traveler.travelerId);
    if (!traveler) {
      throw new AppError(404, "Traveler not found");
    }
    res.json(traveler);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
