import formatOrderReference from "./orderReference.js";

const statusLabels = {
  pending: "pending",
  successful: "successful",
  confirmed: "confirmed",
  processing: "being prepared",
  shipped: "shipped",
  delivered: "delivered",
  completed: "completed",
  cancelled: "cancelled",
};

function getId(value) {
  return value?._id || value;
}

export function createOrderStatusNotification(order, status, createdAt = new Date()) {
  const orderId = getId(order._id);
  return {
    sourceKey: `order:${orderId}:${status}`,
    user: getId(order.user),
    order: orderId,
    type: "order_status",
    status,
    message: `Your order ${formatOrderReference(orderId)} is now ${statusLabels[status] || status}.`,
    createdAt,
    clearedAt: null,
  };
}
