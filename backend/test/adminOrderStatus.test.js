import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceOrderStatus,
  canAdvanceOrderStatus,
  getNextOrderStatus,
} from "../utils/adminOrderStatus.js";

test("manual-payment orders can progress through fulfillment while remaining unpaid", () => {
  const order = {
    orderType: "payment",
    paymentProvider: "manual",
    paymentStatus: "pending",
    status: "pending",
  };

  for (const status of [
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "completed",
  ]) {
    assert.equal(canAdvanceOrderStatus(order, status), true);
    order.status = status;
  }

  assert.equal(order.paymentStatus, "pending");
});

test("unpaid online-payment orders cannot be confirmed", () => {
  assert.equal(
    canAdvanceOrderStatus(
      {
        orderType: "payment",
        paymentProvider: "razorpay",
        paymentStatus: "pending",
        status: "pending",
      },
      "confirmed",
    ),
    false,
  );
});

test("completed is the next status after delivery", () => {
  assert.equal(getNextOrderStatus("delivered"), "completed");
});

test("advancing an order persists only the requested fulfillment status", () => {
  const order = {
    orderType: "payment",
    paymentProvider: "manual",
    paymentStatus: "pending",
    status: "delivered",
  };

  assert.equal(advanceOrderStatus(order, "completed"), true);
  assert.equal(order.status, "completed");
  assert.equal(order.paymentStatus, "pending");
});
