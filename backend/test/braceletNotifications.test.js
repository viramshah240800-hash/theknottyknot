import assert from "node:assert/strict";
import test from "node:test";
import {
  getBraceletNotificationHistory,
  recordBraceletOrderUpdate,
} from "../utils/braceletNotifications.js";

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

test("bracelet status changes and new admin replies create user notifications", () => {
  const submittedAt = new Date("2026-12-01T10:00:00.000Z");
  const acceptedAt = new Date("2026-12-02T10:00:00.000Z");
  const repliedAt = new Date("2026-12-03T10:00:00.000Z");
  const order = {
    status: "pending",
    adminResponse: "",
    notifications: [],
    createdAt: submittedAt,
  };

  recordBraceletOrderUpdate(
    order,
    { status: "approved", adminResponse: "We can make this design." },
    acceptedAt,
  );
  recordBraceletOrderUpdate(
    order,
    { status: "approved", adminResponse: "Your order is being prepared." },
    repliedAt,
  );

  assert.deepEqual(
    order.notifications.map(({ type, status, message, createdAt }) => [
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
        "approved",
        "approved",
        "We can make this design.",
        acceptedAt,
      ],
      [
        "reply",
        "approved",
        "Your order is being prepared.",
        repliedAt,
      ],
    ],
  );
});

test("notification events are appended without removing request history", () => {
  const order = {
    _id: "bracelet-1",
    status: "approved",
    adminResponse: "",
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-02T10:00:00.000Z"),
    charms: [{ name: "Daisy" }],
    notifications: [
      {
        type: "submitted",
        status: "pending",
        message: "Request received.",
        createdAt: new Date("2026-12-01T10:00:00.000Z"),
      },
      {
        type: "approved",
        status: "approved",
        message: "Accepted.",
        createdAt: new Date("2026-12-02T10:00:00.000Z"),
      },
    ],
  };
  recordBraceletOrderUpdate(order, {
    status: "rejected",
    adminResponse: "Unable to make this design.",
  });
  assert.equal(order.notifications.length, 3);
  assert.equal(order.notifications[2].type, "rejected");
  assert.equal(order.notifications[2].message, "Unable to make this design.");
});
