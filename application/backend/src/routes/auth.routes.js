const express = require("express");
const authService = require("../services/auth.service");
const AppError = require("../utils/AppError");

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

router.post("/register", async (req, res, next) => {
  try {
    const { name, age, email, username, password } = req.body ?? {};

    if (!isNonEmptyString(name)) {
      throw new AppError(400, "name is required");
    }
    if (!isNonEmptyString(email) || !EMAIL_RE.test(email)) {
      throw new AppError(400, "a valid email is required");
    }
    if (!isNonEmptyString(username) || username.trim().length < 3) {
      throw new AppError(400, "username must be at least 3 characters");
    }
    if (!isNonEmptyString(password) || password.length < 8) {
      throw new AppError(400, "password must be at least 8 characters");
    }
    if (age !== undefined && age !== null && (!Number.isInteger(age) || age < 0 || age > 255)) {
      throw new AppError(400, "age must be a whole number between 0 and 255");
    }

    const result = await authService.register({
      name: name.trim(),
      age: age ?? null,
      email: email.trim().toLowerCase(),
      username: username.trim(),
      password,
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      throw new AppError(400, "email and password are required");
    }

    const result = await authService.login({
      email: email.trim().toLowerCase(),
      password,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
