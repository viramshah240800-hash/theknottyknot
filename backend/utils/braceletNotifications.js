import { randomUUID } from "node:crypto";

export const braceletSubmittedMessage =
  "Thanks for your bracelet request! Our team will review your design and get back to you soon.";

function statusMessage(status) {
  if (status === "approved") {
    return "Your bracelet request has been accepted.";
  }
  if (status === "rejected") {
    return "Your bracelet request has been rejected.";
  }
  return "Your bracelet request is awaiting review.";
}

export function getBraceletNotificationHistory(order) {
  if (Array.isArray(order.notifications) && order.notifications.length > 0) {
    return order.notifications;
  }

  const submittedAt = order.createdAt || new Date();
  const notifications = [
    {
      type: "submitted",
      status: "pending",
      message: braceletSubmittedMessage,
      createdAt: submittedAt,
    },
  ];

  if (order.status && order.status !== "pending") {
    notifications.push({
      type: order.status,
      status: order.status,
      message: order.adminResponse || statusMessage(order.status),
      createdAt: order.updatedAt || submittedAt,
    });
  }

  return notifications;
}

export function recordBraceletOrderUpdate(
  order,
  { status, adminResponse },
  createdAt = new Date(),
) {
  const previousStatus = order.status;
  const previousResponse = order.adminResponse || "";
  const notifications = getBraceletNotificationHistory(order);
  let newNotification = null;

  order.status = status;
  order.adminResponse = adminResponse;
  order.notifications = notifications;

  if (status !== previousStatus) {
    newNotification = {
      type: status,
      eventId: randomUUID(),
      status,
      message: adminResponse || statusMessage(status),
      createdAt,
    };
    order.notifications.push(newNotification);
  } else if (adminResponse !== previousResponse && adminResponse) {
    newNotification = {
      type: "reply",
      eventId: randomUUID(),
      status,
      message: adminResponse,
      createdAt,
    };
    order.notifications.push(newNotification);
  }

  return newNotification;
}
