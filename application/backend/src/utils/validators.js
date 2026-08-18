const AppError = require("./AppError");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/;
const CURRENCY_CODE_RE = /^[A-Z]{3}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Must match the ItineraryItem.item_type ENUM in schema.sql
const ITINERARY_ITEM_TYPES = [
  "Activity",
  "Accommodation",
  "Food Stop",
  "Transportation",
  "Flight",
  "Attraction",
  "Shop",
  "Other",
];

// Must match the Expense.expense_status ENUM in schema.sql
const EXPENSE_STATUSES = ["Estimated", "Confirmed", "Paid", "Cancelled"];

// Must match the GroupTraveler.role ENUM in schema.sql
const GROUP_TRAVELER_ROLES = ["Coordinator", "Member"];

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidDate(value) {
  return value === undefined || value === null || (typeof value === "string" && DATE_RE.test(value));
}

function isValidDatetime(value) {
  return value === undefined || value === null || (typeof value === "string" && DATETIME_RE.test(value));
}

// Accepts "YYYY-MM-DD HH:MM[:SS]" or ISO "YYYY-MM-DDTHH:MM[:SS]" and
// normalizes to the MySQL DATETIME literal format.
function normalizeDatetime(value) {
  if (value === undefined || value === null) return null;
  let normalized = value.replace("T", " ");
  if (normalized.length === 16) normalized += ":00";
  return normalized;
}

function parsePositiveInt(value, label) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, `${label} must be a positive integer`);
  }
  return n;
}

function parsePositiveDecimal(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    throw new AppError(400, `${label} must be a positive number`);
  }
  return n;
}

function isValidCurrencyCode(value) {
  return typeof value === "string" && CURRENCY_CODE_RE.test(value);
}

// Validates itinerary item fields from a request body.
// partial=false (create): requires name + itemType, returns every column with null defaults.
// partial=true (patch): only validates and returns the fields that were provided.
function parseItineraryItemFields(body, { partial = false } = {}) {
  const src = body ?? {};
  const out = {};

  const has = (key) => src[key] !== undefined;

  if (!partial || has("name")) {
    if (!isNonEmptyString(src.name)) throw new AppError(400, "name is required");
    out.name = src.name.trim();
  }

  if (!partial || has("itemType")) {
    if (!ITINERARY_ITEM_TYPES.includes(src.itemType)) {
      throw new AppError(400, `itemType must be one of: ${ITINERARY_ITEM_TYPES.join(", ")}`);
    }
    out.itemType = src.itemType;
  }

  if (!partial || has("description")) {
    out.description = isNonEmptyString(src.description) ? src.description.trim() : null;
  }

  if (!partial || has("startDatetime")) {
    if (!isValidDatetime(src.startDatetime)) {
      throw new AppError(400, "startDatetime must be in YYYY-MM-DD HH:MM[:SS] format");
    }
    out.startDatetime = normalizeDatetime(src.startDatetime ?? null);
  }

  if (!partial || has("endDatetime")) {
    if (!isValidDatetime(src.endDatetime)) {
      throw new AppError(400, "endDatetime must be in YYYY-MM-DD HH:MM[:SS] format");
    }
    out.endDatetime = normalizeDatetime(src.endDatetime ?? null);
  }

  if (!partial || has("dayNumber")) {
    out.dayNumber =
      src.dayNumber === undefined || src.dayNumber === null
        ? null
        : parsePositiveInt(src.dayNumber, "dayNumber");
  }

  if (!partial || has("locationName")) {
    out.locationName = isNonEmptyString(src.locationName) ? src.locationName.trim() : null;
  }

  if (!partial || has("address")) {
    out.address = isNonEmptyString(src.address) ? src.address.trim() : null;
  }

  if (!partial || has("travelTimeMinutes")) {
    if (src.travelTimeMinutes === undefined || src.travelTimeMinutes === null) {
      out.travelTimeMinutes = null;
    } else {
      const n = Number(src.travelTimeMinutes);
      if (!Number.isInteger(n) || n < 0) {
        throw new AppError(400, "travelTimeMinutes must be a non-negative integer");
      }
      out.travelTimeMinutes = n;
    }
  }

  if (!partial || has("flightDetails")) {
    out.flightDetails = isNonEmptyString(src.flightDetails) ? src.flightDetails.trim() : null;
  }

  if (!partial || has("destinationId")) {
    out.destinationId =
      src.destinationId === undefined || src.destinationId === null
        ? null
        : parsePositiveInt(src.destinationId, "destinationId");
  }

  if (!partial || has("poiId")) {
    out.poiId =
      src.poiId === undefined || src.poiId === null ? null : parsePositiveInt(src.poiId, "poiId");
  }

  return out;
}

// partial=false (create): requires budgetCeiling + currencyCode.
// partial=true (patch): only validates and returns the fields that were provided.
function parseBudgetFields(body, { partial = false } = {}) {
  const src = body ?? {};
  const out = {};

  const has = (key) => src[key] !== undefined;

  if (!partial || has("budgetCeiling")) {
    out.budgetCeiling = parsePositiveDecimal(src.budgetCeiling, "budgetCeiling");
  }

  if (!partial || has("currencyCode")) {
    if (!isValidCurrencyCode(src.currencyCode)) {
      throw new AppError(400, "currencyCode must be a 3-letter ISO 4217 code");
    }
    out.currencyCode = src.currencyCode;
  }

  if (!partial || has("notes")) {
    out.notes = isNonEmptyString(src.notes) ? src.notes.trim() : null;
  }

  return out;
}

// partial=false (create): requires description, amount, currencyCode, itineraryItemId;
// expenseStatus defaults to 'Estimated' when omitted.
// partial=true (patch): only validates and returns the fields that were provided.
function parseExpenseFields(body, { partial = false } = {}) {
  const src = body ?? {};
  const out = {};

  const has = (key) => src[key] !== undefined;

  if (!partial || has("description")) {
    if (!isNonEmptyString(src.description)) throw new AppError(400, "description is required");
    out.description = src.description.trim();
  }

  if (!partial || has("amount")) {
    out.amount = parsePositiveDecimal(src.amount, "amount");
  }

  if (!partial || has("currencyCode")) {
    if (!isValidCurrencyCode(src.currencyCode)) {
      throw new AppError(400, "currencyCode must be a 3-letter ISO 4217 code");
    }
    out.currencyCode = src.currencyCode;
  }

  if (!partial || has("itineraryItemId")) {
    out.itineraryItemId = parsePositiveInt(src.itineraryItemId, "itineraryItemId");
  }

  if (!partial || has("paidByTravelerId")) {
    out.paidByTravelerId =
      src.paidByTravelerId === undefined || src.paidByTravelerId === null
        ? null
        : parsePositiveInt(src.paidByTravelerId, "paidByTravelerId");
  }

  if (!partial || has("expenseStatus")) {
    const status = has("expenseStatus") ? src.expenseStatus : "Estimated";
    if (!EXPENSE_STATUSES.includes(status)) {
      throw new AppError(400, `expenseStatus must be one of: ${EXPENSE_STATUSES.join(", ")}`);
    }
    out.expenseStatus = status;
  }

  return out;
}

// partial=false (create): requires groupTravelerId, shareAmount, currencyCode; isPaid defaults to false.
// partial=true (patch): groupTravelerId can't be changed after creation (delete + recreate instead);
// only validates and returns the other fields that were provided.
function parseSharedExpenseFields(body, { partial = false } = {}) {
  const src = body ?? {};
  const out = {};

  const has = (key) => src[key] !== undefined;

  if (!partial) {
    out.groupTravelerId = parsePositiveInt(src.groupTravelerId, "groupTravelerId");
  }

  if (!partial || has("shareAmount")) {
    out.shareAmount = parsePositiveDecimal(src.shareAmount, "shareAmount");
  }

  if (!partial || has("currencyCode")) {
    if (!isValidCurrencyCode(src.currencyCode)) {
      throw new AppError(400, "currencyCode must be a 3-letter ISO 4217 code");
    }
    out.currencyCode = src.currencyCode;
  }

  if (!partial || has("isPaid")) {
    out.isPaid = has("isPaid") ? Boolean(src.isPaid) : false;
  }

  return out;
}

// partial=false (create): requires name; category defaults to Other and
// isPacked defaults to false. partial=true (patch): validates only supplied fields.
function parsePackingItemFields(body, { partial = false } = {}) {
  const src = body ?? {};
  const out = {};
  const has = (key) => src[key] !== undefined;

  if (!partial || has("name")) {
    if (!isNonEmptyString(src.name)) throw new AppError(400, "name is required");
    if (src.name.trim().length > 100) {
      throw new AppError(400, "name must be 100 characters or fewer");
    }
    out.name = src.name.trim();
  }

  if (!partial || has("category")) {
    const category = has("category") ? src.category : "Other";
    if (!isNonEmptyString(category)) throw new AppError(400, "category must be a non-empty string");
    if (category.trim().length > 50) {
      throw new AppError(400, "category must be 50 characters or fewer");
    }
    out.category = category.trim();
  }

  if (!partial || has("isPacked")) {
    const isPacked = has("isPacked") ? src.isPacked : false;
    if (typeof isPacked !== "boolean") {
      throw new AppError(400, "isPacked must be a boolean");
    }
    out.isPacked = isPacked;
  }

  return out;
}

// PATCH /travelers/me accepts any subset of these fields. Home country and
// currency may be null so a traveler can clear a previously saved preference.
function parseTravelerProfileFields(body) {
  const src = body ?? {};
  const out = {};

  if (src.name !== undefined) {
    if (!isNonEmptyString(src.name)) {
      throw new AppError(400, "name must be a non-empty string");
    }
    if (src.name.trim().length > 45) {
      throw new AppError(400, "name must be 45 characters or fewer");
    }
    out.name = src.name.trim();
  }

  if (src.email !== undefined) {
    if (typeof src.email !== "string" || !EMAIL_RE.test(src.email.trim())) {
      throw new AppError(400, "email must be a valid email address");
    }
    if (src.email.trim().length > 100) {
      throw new AppError(400, "email must be 100 characters or fewer");
    }
    out.email = src.email.trim().toLowerCase();
  }

  if (src.homeCountryId !== undefined) {
    out.homeCountryId =
      src.homeCountryId === null ? null : parsePositiveInt(src.homeCountryId, "homeCountryId");
  }

  if (src.homeCurrencyCode !== undefined) {
    if (src.homeCurrencyCode === null) {
      out.homeCurrencyCode = null;
    } else {
      const currencyCode =
        typeof src.homeCurrencyCode === "string"
          ? src.homeCurrencyCode.trim().toUpperCase()
          : src.homeCurrencyCode;
      if (!isValidCurrencyCode(currencyCode)) {
        throw new AppError(400, "homeCurrencyCode must be a 3-letter ISO 4217 code or null");
      }
      out.homeCurrencyCode = currencyCode;
    }
  }

  return out;
}

module.exports = {
  ITINERARY_ITEM_TYPES,
  EXPENSE_STATUSES,
  GROUP_TRAVELER_ROLES,
  isNonEmptyString,
  isValidDate,
  isValidDatetime,
  isValidCurrencyCode,
  normalizeDatetime,
  parsePositiveInt,
  parsePositiveDecimal,
  parseItineraryItemFields,
  parseBudgetFields,
  parseExpenseFields,
  parseSharedExpenseFields,
  parsePackingItemFields,
  parseTravelerProfileFields,
};
