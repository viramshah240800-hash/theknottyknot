import BraceletOrder from "../models/BraceletOrder.js";
import Notification from "../models/Notification.js";
import asyncHandler from "../utils/asyncHandler.js";
import { syncBraceletOrderNotifications } from "../utils/braceletNotificationSync.js";
import { braceletSubmittedMessage } from "../utils/braceletNotifications.js";

export const getMyNotifications = asyncHandler(async (request, response) => {
  const orders = await BraceletOrder.find({ user: request.user._id })
    .select(
      "user notifications createdAt updatedAt status adminResponse charms.name",
    )
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean();
  await Promise.all(orders.map(syncBraceletOrderNotifications));

  const notifications = await Notification.find({
    user: request.user._id,
    clearedAt: null,
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  response.json({
    notifications: notifications.map((notification) => ({
      ...notification,
      message:
        notification.type === "submitted"
          ? braceletSubmittedMessage
          : notification.message,
      orderId: (
        notification.order || notification.braceletOrder
      ).toString(),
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
