import assert from "node:assert/strict";
import mongoose from "mongoose";
import test from "node:test";
import { getMyOrder } from "../controllers/orderController.js";
import Order from "../models/Order.js";

function callHandler(handler, request) {
  return new Promise((resolve, reject) => {
    const response = {
      statusCode: 200,
      body: null,
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(body) {
        this.body = body;
        resolve(this);
      },
    };
    handler(request, response, reject);
  });
}

test("receipt order lookup is restricted to the signed-in customer", async (context) => {
  const orderId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const order = {
    _id: orderId,
    user: userId,
    total: 250,
    items: [{ name: "Crochet flower", quantity: 1 }],
  };
  let query;
  context.mock.method(Order, "findOne", (filter) => {
    query = filter;
    return { lean: async () => order };
  });

  const response = await callHandler(getMyOrder, {
    params: { id: orderId.toString() },
    user: { _id: userId },
  });

  assert.deepEqual(query, { _id: orderId.toString(), user: userId });
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.order.total, 250);
});

test("receipt order lookup rejects invalid IDs without querying orders", async (context) => {
  context.mock.method(Order, "findOne", () => {
    throw new Error("Invalid order IDs must not query the database.");
  });

  const response = await callHandler(getMyOrder, {
    params: { id: "invalid" },
    user: { _id: new mongoose.Types.ObjectId() },
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Invalid order ID.");
});
