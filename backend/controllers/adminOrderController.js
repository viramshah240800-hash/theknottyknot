import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import Order from "../models/Order.js";
import asyncHandler from "../utils/asyncHandler.js";
import { advanceOrderStatus } from "../utils/adminOrderStatus.js";
import formatOrderReference from "../utils/orderReference.js";
import { createOrderStatusNotification } from "../utils/orderNotifications.js";

export const getAdminOrders = asyncHandler(async (_request, response) => {
  const orders = await Order.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  response.json({
    orders: orders.map((order) => ({
      ...order,
      orderReference: formatOrderReference(order._id),
    })),
  });
});

export const updateAdminOrderStatus = asyncHandler(
  async (request, response) => {
    if (!mongoose.isValidObjectId(request.params.id)) {
      return response.status(400).json({ message: "Invalid order ID." });
    }

    const session = await mongoose.startSession();
    let order;
    let result = "ok";
    try {
      await session.withTransaction(async () => {
        order = await Order.findById(request.params.id).session(session);
        if (!order) {
          result = "not_found";
          return;
        }

        if (!advanceOrderStatus(order, request.body?.status)) {
          result = "invalid_status";
          return;
        }

        await order.save({ session });
        const notification = createOrderStatusNotification(
          order,
          order.status,
          order.updatedAt,
        );
        await Notification.updateOne(
          { sourceKey: notification.sourceKey },
          { $setOnInsert: notification },
          { upsert: true, session },
        );
      });
    } finally {
      await session.endSession();
    }

    if (result === "not_found") {
      return response.status(404).json({ message: "Order not found." });
    }

    if (result === "invalid_status") {
      return response.status(409).json({
        message:
          "This order cannot move to that status. Orders must be processed in sequence, and online-payment orders must be paid before confirmation.",
      });
    }

    response.json({ order });
  },
);
