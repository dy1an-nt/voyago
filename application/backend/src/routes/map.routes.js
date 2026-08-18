const express = require("express");
const { createGeoapifyAdapter } = require("../adapters/geoapify.adapter");
const AppError = require("../utils/AppError");

const router = express.Router();
const mapAdapter = createGeoapifyAdapter();
const requestWindows = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 60;

function parseBoundedNumber(value, label, min, max, fallback) {
  if ((value === undefined || value === "") && fallback !== undefined) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new AppError(400, `${label} must be between ${min} and ${max}`);
  }
  return number;
}

function parseMarkers(value) {
  if (value === undefined || value === "") return [];
  const markers = String(value).split("|");
  if (markers.length > 10) throw new AppError(400, "markers must contain at most 10 coordinates");
  return markers.map((marker) => {
    const [lat, lon, ...extra] = marker.split(",");
    if (extra.length > 0) throw new AppError(400, "markers must use latitude,longitude pairs");
    return {
      latitude: parseBoundedNumber(lat, "marker latitude", -90, 90),
      longitude: parseBoundedNumber(lon, "marker longitude", -180, 180),
    };
  });
}

function enforceRateLimit(req) {
  const now = Date.now();
  const key = req.ip || "unknown";
  const current = requestWindows.get(key);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    requestWindows.set(key, { startedAt: now, count: 1 });
    return;
  }
  current.count += 1;
  if (current.count > MAX_REQUESTS_PER_WINDOW) {
    throw new AppError(429, "Map request limit exceeded; try again in a minute");
  }
}

router.get("/static", async (req, res, next) => {
  try {
    enforceRateLimit(req);
    const latitude = parseBoundedNumber(req.query.lat, "lat", -90, 90);
    const longitude = parseBoundedNumber(req.query.lon, "lon", -180, 180);
    const zoom = parseBoundedNumber(req.query.zoom, "zoom", 1, 20, 12);
    const width = parseBoundedNumber(req.query.width, "width", 240, 1200, 800);
    const height = parseBoundedNumber(req.query.height, "height", 180, 800, 450);
    const markers = parseMarkers(req.query.markers);
    const image = await mapAdapter.getStaticMap({ latitude, longitude, zoom, width, height, markers });

    res.set("Content-Type", "image/png");
    res.set("Cache-Control", "public, max-age=86400");
    res.send(image);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.parseBoundedNumber = parseBoundedNumber;
module.exports.parseMarkers = parseMarkers;
