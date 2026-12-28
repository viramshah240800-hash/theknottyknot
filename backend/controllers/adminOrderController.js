import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import Order from "../models/Order.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  advanceOrderStatus,
  canCancelOrder,
} from "../utils/adminOrderStatus.js";
import formatOrderReference from "../utils/orderReference.js";
import { createOrderStatusNotification } from "../utils/orderNotifications.js";
import { restoreOrderInventory, reserveOrderInventory } from "../utils/orderInventory.js";
import {
  getRazorpayCredentials,
  razorpayRequest,
} from "../utils/razorpay.js";

function createHttpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode, expose: true });
}

async function saveStatusNotification(order, session) {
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
}

async function cancelAdminOrder(request, response) {
  const session = await mongoose.startSession();
  let order;
  let result = "ok";
  let cancellationRequestedAt;
  let needsRazorpayRefund = false;
  let existingRefundId;
  let credentials;

  try {
    await session.withTransaction(async () => {
      order = await Order.findById(request.params.id).session(session);
      if (!order) {
        result = "not_found";
        return;
      }

      if (order.cancellationRequestedAt) {
        if (order.razorpayRefundId && order.paymentStatus === "refunded") {
          cancellationRequestedAt = order.cancellationRequestedAt;
          existingRefundId = order.razorpayRefundId;
          needsRazorpayRefund = true;
          result = "resume_refund";
          return;
        }
        result = "cancellation_in_progress";
        return;
      }

      if (!canCancelOrder(order)) {
        result = "invalid_status";
        return;
      }

      if (
        order.paymentProvider === "razorpay" &&
        order.paymentStatus === "paid"
      ) {
        credentials = getRazorpayCredentials();
        if (!credentials) {
          result = "payment_not_configured";
          return;
        }
        if (!order.razorpayPaymentId) {
          result = "payment_reference_missing";
          return;
        }

        cancellationRequestedAt = new Date();
        order.cancellationRequestedAt = cancellationRequestedAt;
        await order.save({ session });
        needsRazorpayRefund = true;
        result = "refund";
        return;
      }

      await restoreOrderInventory(order, session);
      order.status = "cancelled";
      order.cancelledAt = new Date();
      await order.save({ session });
      await saveStatusNotification(order, session);
    });
  } finally {
    await session.endSession();
  }

  if (result === "not_found") {
    return response.status(404).json({ message: "Order not found." });
  }
  if (result === "invalid_status") {
    return response.status(409).json({
      message: "Only confirmed or processing orders can be cancelled.",
    });
  }
  if (result === "cancellation_in_progress") {
    return response.status(409).json({
      message: "This order's cancellation is already being processed.",
    });
  }
  if (result === "payment_not_configured") {
    return response.status(503).json({
      message: "Razorpay must be configured to refund this order.",
    });
  }
  if (result === "payment_reference_missing") {
    return response.status(409).json({
      message: "The Razorpay payment reference is missing; the order was not cancelled.",
    });
  }

  if (!needsRazorpayRefund) {
    return response.json({ order });
  }

  let refundId = existingRefundId;
  let refundStatus = order.razorpayRefundStatus;
  if (!refundId) {
    let refund;
    try {
      refund = await razorpayRequest(
        `/payments/${encodeURIComponent(order.razorpayPaymentId)}/refund`,
        credentials,
        {
          method: "POST",
          body: JSON.stringify({
            amount: Math.round(order.total * 100),
            notes: {
              reason: "Order cancelled by admin",
              orderId: order._id.toString(),
            },
          }),
        },
      );
      if (
        typeof refund.id !== "string" ||
        !["pending", "processed"].includes(refund.status)
      ) {
        throw createHttpError(
          502,
          "Razorpay did not confirm the refund request.",
        );
      }
    } catch (refundError) {
      await Order.updateOne(
        { _id: order._id, cancellationRequestedAt },
        { $unset: { cancellationRequestedAt: 1 } },
      );
      throw refundError;
    }

    refundId = refund.id;
    refundStatus = refund.status;
    const savedRefund = await Order.updateOne(
      { _id: order._id, cancellationRequestedAt },
      {
        $set: {
          razorpayRefundId: refundId,
          razorpayRefundStatus: refundStatus,
          paymentStatus: "refunded",
          paymentRefundedAt: new Date(),
        },
      },
    );
    if (savedRefund.modifiedCount !== 1) {
      throw createHttpError(
        502,
        "Razorpay accepted the refund, but it could not be saved to the order. Contact support before retrying.",
      );
    }
  }

  const finalizationSession = await mongoose.startSession();
  let finalizationResult = "ok";
  let finalizationError;
  try {
    await finalizationSession.withTransaction(async () => {
      order = await Order.findOne({
        _id: request.params.id,
        cancellationRequestedAt,
        razorpayRefundId: refundId,
      }).session(finalizationSession);
      if (!order) {
        finalizationResult = "not_found";
        return;
      }

      await restoreOrderInventory(order, finalizationSession);
      order.status = "cancelled";
      order.cancelledAt = new Date();
      order.paymentStatus = "refunded";
      order.paymentRefundedAt = order.paymentRefundedAt || new Date();
      order.razorpayRefundStatus = refundStatus;
      order.cancellationRequestedAt = undefined;
      await order.save({ session: finalizationSession });
      await saveStatusNotification(order, finalizationSession);
    });
  } catch (error) {
    finalizationError = error;
  } finally {
    await finalizationSession.endSession();
  }

  if (finalizationError) {
    console.error(
      `Razorpay refund ${refundId} was accepted, but order cancellation did not finish.`,
      finalizationError,
    );
    const detail = finalizationError.expose
      ? ` ${finalizationError.message}`
      : "";
    throw createHttpError(
      502,
      `The Razorpay refund was accepted, but cancellation and stock return could not finish.${detail} Retry from the dashboard or contact support.`,
    );
  }

  if (finalizationResult === "not_found") {
    return response.status(409).json({
      message:
        "The refund was accepted, but the order could not be finalized. Contact support before retrying.",
    });
  }

  response.json({ order });
}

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

    if (request.body?.status === "cancelled") {
      return cancelAdminOrder(request, response);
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

        if (
          order.status === "processing" &&
          order.orderType !== "request" &&
          !order.inventoryReserved
        ) {
          await reserveOrderInventory(order, session);
        }

        await order.save({ session });
        await saveStatusNotification(order, session);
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
