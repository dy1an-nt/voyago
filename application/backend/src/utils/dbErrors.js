const AppError = require("./AppError");

// Translates MySQL constraint violations into client errors so routes
// return 4xx instead of a generic 500 when a FK target is missing or a
// unique constraint is hit.
function mapDbError(err) {
  if (err instanceof AppError) return err;
  if (err && err.code === "ER_NO_REFERENCED_ROW_2") {
    return new AppError(400, "A referenced record does not exist");
  }
  if (err && err.code === "ER_DUP_ENTRY") {
    return new AppError(409, "Duplicate entry");
  }
  return err;
}

module.exports = mapDbError;
