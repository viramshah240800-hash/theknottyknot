const nextOrderStatus = {
  pending: "confirmed",
  successful: "confirmed",
  confirmed: "processing",
  processing: "shipped",
  shipped: "delivered",
  delivered: "completed",
};

export function getNextOrderStatus(status) {
  return nextOrderStatus[status];
}

export function canAdvanceOrderStatus(order, requestedStatus) {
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
