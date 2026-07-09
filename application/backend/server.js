require("dotenv").config();

const express = require("express");
const cors = require("cors");
const healthRoutes = require("./src/routes/health.routes");
const authRoutes = require("./src/routes/auth.routes");
const travelerRoutes = require("./src/routes/traveler.routes");
const destinationRoutes = require("./src/routes/destination.routes");
const tripRoutes = require("./src/routes/trip.routes");
const { notFound, errorHandler } = require("./src/middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use("/api", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/travelers", travelerRoutes);
app.use("/api/destinations", destinationRoutes);
app.use("/api/trips", tripRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`VoyaGo backend listening on port ${PORT}`);
});
