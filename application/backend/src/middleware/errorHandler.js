const AppError = require("../utils/AppError");

function notFound(req, res, next) {
  next(new AppError(404, "Not found"));
}

// express.json() rejects a bad request body by throwing a body-parser error
// rather than an AppError. Those carry a `type` identifying the failure, and
// they are the client's fault, not ours - without this map they fell through
// to the 500 branch below and reported "Internal server error" for what is
// really a malformed request.
const BODY_PARSER_ERRORS = {
  "entity.parse.failed": [400, "Malformed JSON in request body"],
  "entity.too.large": [413, "Request body is too large"],
};

// Centralized JSON error formatting so every route/service can just throw
// AppError (or let unexpected errors bubble up) and get one consistent shape.
function errorHandler(err, req, res, next) {
  let statusCode = 500;
  let message = "Internal server error";

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (BODY_PARSER_ERRORS[err?.type]) {
    [statusCode, message] = BODY_PARSER_ERRORS[err.type];
  }

  // Only genuine faults are worth a stack trace; a client sending bad JSON is
  // not an incident and should not fill the logs.
  if (statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({ error: { message } });
}

module.exports = { notFound, errorHandler };
