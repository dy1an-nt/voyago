const AppError = require("./AppError");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/;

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

module.exports = {
  ITINERARY_ITEM_TYPES,
  isNonEmptyString,
  isValidDate,
  isValidDatetime,
  normalizeDatetime,
  parsePositiveInt,
  parseItineraryItemFields,
};
