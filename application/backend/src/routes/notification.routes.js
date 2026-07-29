const express = require("express");
const requireAuth = require("../middleware/auth");
const notificationService = require("../services/notification.service");
const { parsePositiveInt } = require("../utils/validators");
const AppError = require("../utils/AppError");

// Mounted at /api/notifications
const router = express.Router();

router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const { type, unread } = req.query;
    if (type !== undefined && !notificationService.NOTIFICATION_TYPES.includes(type)) {
      throw new AppError(
        400,
        `type must be one of: ${notificationService.NOTIFICATION_TYPES.join(", ")}`
      );
    }

    const notifications = await notificationService.listForTraveler(req.traveler.travelerId, {
      type: type ?? null,
      unreadOnly: unread === "true",
    });
    res.json({
      results: notifications,
      unreadCount: notifications.filter((notification) => !notification.isRead).length,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/unread-count", async (req, res, next) => {
  try {
    const unreadCount = await notificationService.countUnread(req.traveler.travelerId);
    res.json({ unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch("/read-all", async (req, res, next) => {
  try {
    const result = await notificationService.markAllRead(req.traveler.travelerId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.patch("/:notificationId/read", async (req, res, next) => {
  try {
    const notificationId = parsePositiveInt(req.params.notificationId, "notificationId");
    const isRead = req.body?.isRead === undefined ? true : Boolean(req.body.isRead);
    const notification = await notificationService.markRead(
      req.traveler.travelerId,
      notificationId,
      isRead
    );
    res.json(notification);
  } catch (err) {
    next(err);
  }
});

router.delete("/:notificationId", async (req, res, next) => {
  try {
    const notificationId = parsePositiveInt(req.params.notificationId, "notificationId");
    await notificationService.remove(req.traveler.travelerId, notificationId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
