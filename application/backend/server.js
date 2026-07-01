require("dotenv").config();

const express = require("express");
const healthRoutes = require("./src/routes/health.routes");

const app = express();
const PORT = process.env.PORT || 3000;

app.use("/api", healthRoutes);

app.listen(PORT, () => {
  console.log(`VoyaGo backend listening on port ${PORT}`);
});
