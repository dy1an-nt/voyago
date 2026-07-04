const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(new AppError(401, "Missing or invalid Authorization header"));
  }

  const token = header.slice("Bearer ".length);

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.traveler = { travelerId: payload.travelerId, profileId: payload.profileId };
    next();
  } catch (err) {
    next(new AppError(401, "Invalid or expired token"));
  }
}

module.exports = requireAuth;
