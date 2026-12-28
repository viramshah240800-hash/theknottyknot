const nextOrderStatus = {
  pending: "confirmed",
  successful: "confirmed",
  confirmed: "processing",
  processing: "shipped",
  shipped: "delivered",
  delivered: "completed",
};
const cancellableOrderStatuses = new Set(["confirmed", "processing"]);

export function getNextOrderStatus(status) {
  return nextOrderStatus[status];
}

export function canCancelOrder(order) {
  return (
    cancellableOrderStatuses.has(order.status) &&
    order.orderType !== "demo" &&
    !order.cancellationRequestedAt
  );
}

export function canAdvanceOrderStatus(order, requestedStatus) {
  if (order.cancellationRequestedAt) {
    return false;
  }

  const expectedStatus = getNextOrderStatus(order.status);
  if (!expectedStatus || requestedStatus !== expectedStatus) {
    return false;
  }

  return (
    expectedStatus !== "confirmed" ||
    order.orderType === "request" ||
    order.paymentStatus === "paid" ||
    order.paymentProvider === "manual"
  );
}

export function advanceOrderStatus(order, requestedStatus) {
  if (!canAdvanceOrderStatus(order, requestedStatus)) {
    return false;
  }

  order.status = requestedStatus;
  return true;
}
