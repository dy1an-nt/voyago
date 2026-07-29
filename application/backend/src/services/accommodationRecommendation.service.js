const budgetService = require("./budget.service");
const tripDestinationService = require("./tripDestination.service");
const { createTripadvisorHotelsAdapter } = require("../adapters/tripadvisorHotels.adapter");

function dateOnly(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return String(value || "").match(/^\d{4}-\d{2}-\d{2}/)?.[0] || null;
}

function nightsBetween(startDate, endDate) {
  const start = new Date(`${dateOnly(startDate)}T00:00:00Z`);
  const end = new Date(`${dateOnly(endDate)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / 86400000));
}

function withStayCost(item, nights, destination, travelers = 1) {
  const travelerCount = Math.max(1, Number(travelers) || 1);
  return {
    ...item,
    address: `${destination.city}, ${destination.countryName || ""}`.replace(/, $/, ""),
    nights,
    travelers: travelerCount,
    partyNightlyRate: Math.round(item.nightlyRate * travelerCount * 100) / 100,
    totalCost: Math.round(item.nightlyRate * nights * travelerCount * 100) / 100,
    currency: "USD",
    priceDateMatched: true,
    priceNote: item.priceNote || "Average nightly provider price for the selected dates; taxes and fees may vary.",
  };
}

function selectRecommendations(candidates, budget) {
  const available = Math.max(300, Number(budget?.remaining ?? budget?.budgetCeiling ?? 1500));
  const target = available * 0.32;
  return [...candidates].sort((a, b) => Math.abs(a.totalCost - target) - Math.abs(b.totalCost - target)).slice(0, 3).sort((a, b) => a.totalCost - b.totalCost);
}

async function getForTrip(tripId, trip, deps = {}) {
  const [destinations, budget] = await Promise.all([
    (deps.listDestinations || tripDestinationService.listForTrip)(tripId),
    (deps.getBudget || budgetService.getDetail)(tripId).catch(() => null),
  ]);
  const destination = destinations[0];
  if (!destination) return { nights: nightsBetween(trip.startDate, trip.endDate), candidates: [], recommendations: [] };
  const adapter = deps.adapter || createTripadvisorHotelsAdapter();
  const checkIn = dateOnly(trip.startDate);
  const checkOut = dateOnly(trip.endDate);
  const nights = nightsBetween(checkIn, checkOut);
  const adults = Math.max(1, Number(deps.travelers) || 1);
  const rooms = Math.max(1, Number(deps.rooms) || Math.ceil(adults / 2));

  // The hotel provider is a separate outage domain from flights/Gemini - a
  // missing subscription, rate limit, or provider hiccup here must degrade to
  // no recommendations, same as the null-location case below, not fail the
  // itinerary that's otherwise ready.
  let location, hotels;
  try {
    location = await adapter.resolveDestination(`${destination.city}, ${destination.countryName}`);
    if (!location) return { destination: destination.city, nights, candidates: [], recommendations: [] };
    hotels = await adapter.searchHotels({ geoId: location.geoId, checkIn, checkOut, currency: "USD", adults, rooms });
  } catch (err) {
    console.error("Accommodation provider unavailable:", err.message);
    return { destination: destination.city, nights, candidates: [], recommendations: [] };
  }

  const candidates = hotels.slice(0, 8).map((hotel) => withStayCost(hotel, nights, destination, adults));
  const recommendations = selectRecommendations(candidates, budget);
  const enriched = await Promise.all(recommendations.map(async (hotel) => {
    try {
      const offer = await adapter.getBestOffer({ contentId: hotel.accommodationId, checkIn, checkOut, currency: "USD", adults, rooms });
      return offer ? withStayCost({ ...hotel, ...offer }, nights, destination, adults) : hotel;
    } catch { return hotel; }
  }));
  return {
    destination: destination.city,
    nights,
    travelers: adults,
    rooms,
    budgetCurrency: "USD",
    candidates,
    recommendations: enriched.sort((a, b) => a.totalCost - b.totalCost),
    disclaimer: "Live average nightly prices are supplied by Tripadvisor partners. VoyaGo multiplies the displayed rate by the traveler count and number of nights for the party estimate. Taxes, fees, room occupancy rules, and availability can change before booking.",
  };
}

module.exports = { getForTrip, nightsBetween, withStayCost, selectRecommendations };
