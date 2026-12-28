import Notification from "../models/Notification.js";
import asyncHandler from "../utils/asyncHandler.js";

export const getMyNotifications = asyncHandler(async (request, response) => {
  const notifications = await Notification.find({
    user: request.user._id,
    clearedAt: null,
    order: { $exists: true, $ne: null },
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  response.json({
    notifications: notifications.map((notification) => ({
      ...notification,
      orderId: notification.order.toString(),
      key: notification._id.toString(),
    })),
  });
});

export const clearMyNotifications = asyncHandler(
  async (request, response) => {
    const clearedAt = new Date();
    const result = await Notification.updateMany(
      { user: request.user._id, clearedAt: null },
      { $set: { clearedAt } },
    );

    response.json({ clearedAt, clearedCount: result.modifiedCount });
  },
);
