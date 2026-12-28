import assert from "node:assert/strict";
import test from "node:test";
import Product from "../models/Product.js";
import {
  reserveOrderInventory,
  restoreOrderInventory,
} from "../utils/orderInventory.js";
import { calculateOrderTotals } from "../utils/orderPricing.js";

test("one flat shipping charge is added once to a mixed order", () => {
  const subtotalPaise = 12500 + 3400;

  assert.deepEqual(calculateOrderTotals(subtotalPaise), {
    shippingPaise: 5000,
    totalPaise: 20900,
  });
});

test("order stock is reserved once and restored once", async (context) => {
  let stock = 6;
  const product = { availability: "available" };
  context.mock.method(Product, "findById", () => ({
    session: async () => product,
  }));
  context.mock.method(Product, "updateOne", async (_filter, update) => {
    const change = update.$inc.stock;
    if (stock + change < 0) {
      return { modifiedCount: 0 };
    }
    stock += change;
    return { modifiedCount: 1 };
  });

  const order = {
    inventoryReserved: false,
    items: [{ product: "product-1", name: "Crochet flower", quantity: 2 }],
  };

  await reserveOrderInventory(order, {});
  assert.equal(stock, 4);
  assert.equal(order.inventoryReserved, true);
  assert.equal(order.items[0].inventoryManaged, true);

  await reserveOrderInventory(order, {});
  assert.equal(stock, 4);

  await restoreOrderInventory(order, {});
  assert.equal(stock, 6);
  assert.equal(order.inventoryReserved, false);

  await restoreOrderInventory(order, {});
  assert.equal(stock, 6);
});

test("made-to-order items do not change stock", async (context) => {
  const product = { availability: "made_to_order" };
  context.mock.method(Product, "findById", () => ({
    session: async () => product,
  }));
  context.mock.method(Product, "updateOne", () => {
    throw new Error("Made-to-order inventory should not be changed.");
  });

  const order = {
    inventoryReserved: false,
    items: [{ product: "product-2", name: "Custom scarf", quantity: 1 }],
  };

  await reserveOrderInventory(order, {});
  assert.equal(order.inventoryReserved, true);
  assert.equal(order.items[0].inventoryManaged, false);

  await restoreOrderInventory(order, {});
  assert.equal(order.inventoryReserved, false);
});

test("custom bracelets do not require product inventory", async (context) => {
  context.mock.method(Product, "findById", () => {
    throw new Error("Custom bracelets do not have product inventory.");
  });

  const order = {
    inventoryReserved: false,
    items: [
      {
        kind: "bracelet",
        name: "Custom bracelet",
        quantity: 1,
        bracelet: { charms: [] },
      },
    ],
  };

  await reserveOrderInventory(order, {});
  assert.equal(order.inventoryReserved, true);
  await restoreOrderInventory(order, {});
  assert.equal(order.inventoryReserved, false);
});

test("stock reservation fails when inventory is no longer sufficient", async (context) => {
  const product = { availability: "available" };
  context.mock.method(Product, "findById", () => ({
    session: async () => product,
  }));
  context.mock.method(Product, "updateOne", async () => ({ modifiedCount: 0 }));

  const order = {
    inventoryReserved: false,
    items: [{ product: "product-3", name: "Yarn basket", quantity: 3 }],
  };

  await assert.rejects(
    reserveOrderInventory(order, {}),
    /There is no longer enough stock for Yarn basket/,
  );
  assert.equal(order.inventoryReserved, false);
});
