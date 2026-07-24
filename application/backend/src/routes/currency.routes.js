const express = require("express");
const currencyService = require("../services/currency.service");
const AppError = require("../utils/AppError");

const router = express.Router();

const CURRENCY_CODE_RE = /^[A-Za-z]{3}$/;

router.get("/", async (req, res, next) => {
  try {
    const results = await currencyService.listCurrencies();
    res.json({ results });
  } catch (err) {
    next(err);
  }
});

router.get("/convert", async (req, res, next) => {
  try {
    const amount = Number(req.query.amount);
    const from = typeof req.query.from === "string" ? req.query.from.trim().toUpperCase() : "";
    const to = typeof req.query.to === "string" ? req.query.to.trim().toUpperCase() : "";

    if (!Number.isFinite(amount) || amount < 0) {
      throw new AppError(400, "amount must be a non-negative number");
    }
    if (!CURRENCY_CODE_RE.test(from)) {
      throw new AppError(400, "from must be a 3-letter ISO 4217 currency code");
    }
    if (!CURRENCY_CODE_RE.test(to)) {
      throw new AppError(400, "to must be a 3-letter ISO 4217 currency code");
    }

    const result = await currencyService.convert(amount, from, to);
    res.json({ result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
