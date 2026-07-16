const tripService = require("../services/trip.service");
const { parsePositiveInt } = require("../utils/validators");

// Runs after requireAuth on any route with a :tripId param. Verifies the
// authenticated traveler owns the trip (404 otherwise) and stashes the
// parsed id + trip row on req for the handler.
async function requireTripOwnership(req, res, next) {
  try {
    const tripId = parsePositiveInt(req.params.tripId, "tripId");
    req.trip = await tripService.assertOwned(req.traveler.travelerId, tripId);
    req.tripId = tripId;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = requireTripOwnership;
