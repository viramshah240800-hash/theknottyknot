import assert from "node:assert/strict";
import test from "node:test";
import { getBraceletNotificationHistory } from "../utils/braceletNotifications.js";

test("legacy bracelet requests get a readable submission and current-status log", () => {
  const submittedAt = new Date("2026-12-01T10:00:00.000Z");
  const updatedAt = new Date("2026-12-02T10:00:00.000Z");
  const notifications = getBraceletNotificationHistory({
    status: "rejected",
    adminResponse: "The requested charm is unavailable.",
    createdAt: submittedAt,
    updatedAt,
  });

  assert.deepEqual(
    notifications.map(({ type, status, message, createdAt }) => [
      type,
      status,
      message,
      createdAt,
    ]),
    [
      [
        "submitted",
        "pending",
        "Thanks for your bracelet request! Our team will review your design and get back to you soon.",
        submittedAt,
      ],
      [
        "rejected",
        "rejected",
        "The requested charm is unavailable.",
        updatedAt,
      ],
    ],
  );
});
