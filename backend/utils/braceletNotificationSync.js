import Notification from "../models/Notification.js";
import {
  braceletSubmittedMessage,
  getBraceletNotificationHistory,
} from "./braceletNotifications.js";

function documentId(value) {
  return value && typeof value === "object" && value._id ? value._id : value;
}

export async function syncBraceletOrderNotifications(order) {
  const userId = documentId(order.user);
  const orderId = documentId(order._id);
  const charmNames = (order.charms || [])
    .map((charm) => charm.name)
    .join(" · ");

  for (const [index, event] of getBraceletNotificationHistory(order).entries()) {
    const sourceKey = event.eventId
      ? `${orderId}:${event.eventId}`
      : `legacy:${orderId}:${index}`;

    await Notification.updateOne(
      { sourceKey },
      {
        $setOnInsert: {
          sourceKey,
          user: userId,
          braceletOrder: orderId,
          type: event.type,
          status: event.status,
          ...(event.type === "submitted"
            ? {}
            : { message: event.message || "" }),
          charmNames,
          createdAt: event.createdAt || order.createdAt || new Date(),
          clearedAt: null,
        },
        ...(event.type === "submitted"
          ? { $set: { message: braceletSubmittedMessage } }
          : {}),
      },
      { upsert: true },
    );
  }
}
