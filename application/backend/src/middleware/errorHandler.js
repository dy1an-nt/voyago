const AppError = require("../utils/AppError");

function notFound(req, res, next) {
  next(new AppError(404, "Not found"));
}

// Centralized JSON error formatting so every route/service can just throw
// AppError (or let unexpected errors bubble up) and get one consistent shape.
function errorHandler(err, req, res, next) {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message = err instanceof AppError ? err.message : "Internal server error";

  if (statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({ error: { message } });
}

module.exports = { notFound, errorHandler };
