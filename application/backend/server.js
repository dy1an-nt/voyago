require("dotenv").config();

const express = require("express");
const cors = require("cors");
const healthRoutes = require("./src/routes/health.routes");
const authRoutes = require("./src/routes/auth.routes");
const travelerRoutes = require("./src/routes/traveler.routes");
const destinationRoutes = require("./src/routes/destination.routes");
const { notFound, errorHandler } = require("./src/middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3000;

// Whitelist local development ports dynamically and allow authorization tokens
const allowedOrigins = ['http://localhost:5173', 'http://localhost:5174'];
app.use(cors({
  origin: function (origin, callback) {
    // Allow server-to-server or curl requests (origin is undefined)
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true, // Crucial for passing cookies, authorization, and headers safely
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']
}));


app.use(express.json());

app.use("/api", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/travelers", travelerRoutes);
app.use("/api/destinations", destinationRoutes);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`VoyaGo backend listening on port ${PORT}`);
});
