require("dotenv").config();

const express = require("express");
const cors = require("cors");
const healthRoutes = require("./src/routes/health.routes");
const authRoutes = require("./src/routes/auth.routes");
const travelerRoutes = require("./src/routes/traveler.routes");
const destinationRoutes = require("./src/routes/destination.routes");
const tripRoutes = require("./src/routes/trip.routes");
const tripDestinationRoutes = require("./src/routes/tripDestination.routes");
const tripInterestRoutes = require("./src/routes/tripInterest.routes");
const itineraryRoutes = require("./src/routes/itinerary.routes");
const budgetRoutes = require("./src/routes/budget.routes");
const flightsRoutes = require("./src/routes/flights.routes");
const recommendationRoutes = require("./src/routes/recommendation.routes");
const expenseRoutes = require("./src/routes/expense.routes");
const groupRoutes = require("./src/routes/group.routes");
const groupMemberRoutes = require("./src/routes/groupMember.routes");
const sharedExpenseRoutes = require("./src/routes/sharedExpense.routes");
const currencyRoutes = require("./src/routes/currency.routes");
const notificationRoutes = require("./src/routes/notification.routes");
const tripAdvisoryRoutes = require("./src/routes/tripAdvisory.routes");
const travelerHealthRequirementRoutes = require("./src/routes/travelerHealthRequirement.routes");
const packingItemRoutes = require("./src/routes/packingItem.routes");
const accommodationRecommendationRoutes = require("./src/routes/accommodationRecommendation.routes");
const mapRoutes = require("./src/routes/map.routes");
const pointOfInterestRoutes = require("./src/routes/pointOfInterest.routes");
const { notFound, errorHandler } = require("./src/middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use("/api", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/travelers", travelerRoutes);
app.use("/api/destinations", destinationRoutes);
app.use("/api/destinations/:destinationId/places", pointOfInterestRoutes);
app.use("/api/flights", flightsRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/trips/:tripId/destinations", tripDestinationRoutes);
app.use("/api/trips/:tripId/interests", tripInterestRoutes);
app.use("/api/trips/:tripId/itinerary", itineraryRoutes);
app.use("/api/trips/:tripId/budget", budgetRoutes);
app.use("/api/trips/:tripId/recommendations", recommendationRoutes);
app.use("/api/trips/:tripId/advisories", tripAdvisoryRoutes);
app.use("/api/trips/:tripId/health-requirements", travelerHealthRequirementRoutes);
app.use("/api/trips/:tripId/packing-items", packingItemRoutes);
app.use("/api/trips/:tripId/accommodations", accommodationRecommendationRoutes);
app.use("/api/trips/:tripId/expenses", expenseRoutes);
app.use("/api/trips/:tripId/expenses/:expenseId/shares", sharedExpenseRoutes);
app.use("/api/trips/:tripId/group", groupRoutes);
app.use("/api/trips/:tripId/group/members", groupMemberRoutes);
app.use("/api/currency", currencyRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/maps", mapRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`VoyaGo backend listening on port ${PORT}`);
});
