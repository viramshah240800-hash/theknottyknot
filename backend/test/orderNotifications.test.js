import assert from "node:assert/strict";
import test from "node:test";
import { createOrderStatusNotification } from "../utils/orderNotifications.js";

test("order status notifications include a unique order reference and status", () => {
  const orderId = "507f1f77bcf86cd799439011";
  const userId = "607f1f77bcf86cd799439011";
  const createdAt = new Date("2026-12-25T10:00:00.000Z");
  const notification = createOrderStatusNotification(
    { _id: orderId, user: userId },
    "shipped",
    createdAt,
  );

  assert.equal(
    notification.sourceKey,
    `order:${orderId}:shipped`,
  );
  assert.equal(notification.user, userId);
  assert.equal(notification.order, orderId);
  assert.equal(notification.type, "order_status");
  assert.equal(notification.status, "shipped");
  assert.equal(
    notification.message,
    "Your order TK-507F1F77BCF86CD799439011 is now shipped.",
  );
  assert.equal(notification.createdAt, createdAt);
});
