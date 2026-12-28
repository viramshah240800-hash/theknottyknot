import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Address from "../models/Address.js";
import BraceletOrder from "../models/BraceletOrder.js";
import BraceletStyle from "../models/BraceletStyle.js";
import Cart from "../models/Cart.js";
import Category from "../models/Category.js";
import Charm from "../models/Charm.js";
import Coupon from "../models/Coupon.js";
import CustomOrder from "../models/CustomOrder.js";
import Order from "../models/Order.js";
import Notification from "../models/Notification.js";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import SiteSetting from "../models/SiteSetting.js";
import User from "../models/User.js";
import Wishlist from "../models/Wishlist.js";

test("all database model modules load with their expected names", () => {
  assert.deepEqual(
    [
      User.modelName,
      BraceletStyle.modelName,
      Charm.modelName,
      BraceletOrder.modelName,
      Product.modelName,
      Category.modelName,
      Order.modelName,
      Cart.modelName,
      Wishlist.modelName,
      Coupon.modelName,
      Review.modelName,
      CustomOrder.modelName,
      Notification.modelName,
      Address.modelName,
      SiteSetting.modelName,
    ],
    [
      "User",
      "BraceletStyle",
      "Charm",
      "BraceletOrder",
      "Product",
      "Category",
      "Order",
      "Cart",
      "Wishlist",
      "Coupon",
      "Review",
      "CustomOrder",
      "Notification",
      "Address",
      "SiteSetting",
    ],
  );
});

test("site settings accept an unlimited carousel image list", async () => {
  const setting = new SiteSetting({
    key: "brand",
    logoUrl: "/assets/the-knotty-knot-logo.jpg",
    carouselImages: Array.from(
      { length: 12 },
      (_, index) => `/uploads/products/carousel-${index + 1}.jpg`,
    ),
  });

  await setting.validate();
  assert.equal(setting.carouselImages.length, 12);
});

test("paid orders support completed status while legacy checkout requests start pending", async () => {
  const order = new Order({
    user: new mongoose.Types.ObjectId(),
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        name: "Crochet flower",
        quantity: 1,
        unitPrice: 250,
      },
    ],
    shippingAddress: {
      fullName: "Customer",
      phone: "1234567890",
      street: "1 Handmade Lane",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
      country: "India",
    },
    subtotal: 250,
    shippingCost: 0,
    total: 250,
    orderType: "payment",
    paymentStatus: "paid",
    status: "completed",
  });

  await order.validate();
  assert.equal(order.status, "completed");

  const request = new Order({
    user: new mongoose.Types.ObjectId(),
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        name: "Legacy custom order",
        quantity: 1,
        unitPrice: 250,
      },
    ],
    shippingAddress: {
      fullName: "Customer",
      phone: "1234567890",
      street: "1 Handmade Lane",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
      country: "India",
    },
    subtotal: 250,
    shippingCost: 0,
    total: 250,
    orderType: "request",
    paymentStatus: "not_required",
  });

  await request.validate();
  assert.equal(request.status, "pending");
});

test("cart and paid orders can store a custom bracelet without a product record", async () => {
  const user = new mongoose.Types.ObjectId();
  const style = new mongoose.Types.ObjectId();
  const charm = new mongoose.Types.ObjectId();
  const cart = new Cart({
    user,
    items: [
      {
        kind: "bracelet",
        quantity: 1,
        bracelet: {
          style,
          charms: [{ charm, x: 40, y: 55 }],
          wristSize: "16 cm",
          notes: "Silver clasp.",
        },
      },
    ],
  });
  await cart.validate();

  const order = new Order({
    user,
    items: [
      {
        kind: "bracelet",
        name: "Reguler custom bracelet",
        quantity: 1,
        unitPrice: 100,
        bracelet: {
          braceletStyle: {
            id: style,
            name: "Reguler",
            image: "/api/bracelets/images/assets/reguler-bracelet-base.svg",
            basePrice: 100,
          },
          charms: [
            {
              id: charm,
              name: "Daisy",
              image: "/api/bracelets/images/650000000000000000000002",
              price: 0,
              position: 0,
              x: 40,
              y: 55,
            },
          ],
          wristSize: "16 cm",
          notes: "Silver clasp.",
        },
      },
    ],
    shippingAddress: {
      fullName: "Customer",
      phone: "1234567890",
      street: "1 Handmade Lane",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
      country: "India",
    },
    subtotal: 100,
    shippingCost: 0,
    total: 100,
    orderType: "payment",
    paymentStatus: "pending",
  });
  await order.validate();
  assert.equal(order.items[0].kind, "bracelet");
  assert.equal(order.items[0].bracelet.charms[0].name, "Daisy");
});

test("bracelet orders validate and preserve their submitted charm sequence", async () => {
  const firstCharmId = new mongoose.Types.ObjectId();
  const secondCharmId = new mongoose.Types.ObjectId();
  const order = new BraceletOrder({
    user: new mongoose.Types.ObjectId(),
    braceletStyle: {
      id: new mongoose.Types.ObjectId(),
      name: "Classic chain",
      image: "/uploads/products/classic-chain.jpg",
      basePrice: 300,
    },
    charms: [
      {
        id: firstCharmId,
        name: "Daisy",
        image: "/uploads/products/daisy.jpg",
        price: 0,
        position: 0,
        x: 20,
        y: 30,
      },
      {
        id: secondCharmId,
        name: "Heart",
        image: "/uploads/products/heart.jpg",
        price: 0,
        position: 1,
        x: 70,
        y: 80,
      },
    ],
    shippingAddress: {
      fullName: "Mira Patel",
      phone: "9876543210",
      street: "12 Flower Road",
      city: "Ahmedabad",
      state: "Gujarat",
      postalCode: "380001",
      country: "India",
    },
    totalPrice: 100,
    notifications: [
      {
        type: "submitted",
        status: "pending",
        message: "Request received.",
      },
    ],
  });

  await order.validate();
  assert.equal(order.status, "pending");
  assert.deepEqual(
    order.charms.map((charm) => [charm.name, charm.position, charm.x, charm.y]),
    [["Daisy", 0, 20, 30], ["Heart", 1, 70, 80]],
  );
  assert.equal(order.totalPrice, 100);
  assert.equal(order.shippingAddress.postalCode, "380001");
  assert.equal(order.notifications[0].type, "submitted");

  order.charms = Array.from({ length: 9 }, (_value, position) => ({
    id: new mongoose.Types.ObjectId(),
    name: `Charm ${position}`,
    image: "/uploads/products/charm.jpg",
    price: 1,
    position,
  }));
  const invalidOrder = await order.validate().catch((error) => error);
  assert.equal(invalidOrder.name, "ValidationError");
  assert.ok(invalidOrder.errors.charms);
});

test("legacy bracelet events keep stable fallback keys when hydrated", () => {
  const order = BraceletOrder.hydrate({
    notifications: [
      {
        type: "submitted",
        status: "pending",
        message: "Request received.",
      },
    ],
  });

  assert.equal(order.notifications[0].eventId, undefined);
});

test("user and product fields are validated without a database connection", async () => {
  const invalidUser = new User({ name: "Customer", email: "not-an-email" });
  const userError = await invalidUser.validate().catch((error) => error);
  assert.equal(userError.name, "ValidationError");
  assert.ok(userError.errors.email);
  assert.ok(userError.errors.password);

  const product = new Product({
    name: "Crochet flower",
    description: "A handmade flower.",
    images: ["https://example.com/flower.jpg"],
    price: 20,
    discountPrice: 20,
    category: new mongoose.Types.ObjectId(),
    stock: 2,
  });

  const productError = await product.validate().catch((error) => error);
  assert.equal(productError.name, "ValidationError");
  assert.ok(productError.errors.discountPrice);
  assert.equal(Product.schema.path("category").options.ref, "Category");
});

test("payment orders validate a delivery address", async () => {
  const order = new Order({
    user: new mongoose.Types.ObjectId(),
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        name: "Crochet flower",
        quantity: 1,
        unitPrice: 250,
      },
    ],
    shippingAddress: {
      fullName: "Mira Patel",
      phone: "9876543210",
      street: "12 Flower Road",
      city: "Ahmedabad",
      state: "Gujarat",
      postalCode: "380001",
      country: "India",
    },
    subtotal: 250,
    shippingCost: 0,
    total: 250,
  });

  await order.validate();
  assert.equal(order.shippingAddress.country, "India");
  assert.equal(order.currency, "INR");
});

test("manual-payment orders can be stored as paid and confirmed", async () => {
  const order = new Order({
    user: new mongoose.Types.ObjectId(),
    items: [
      {
        product: new mongoose.Types.ObjectId(),
        name: "Crochet flower",
        quantity: 1,
        unitPrice: 250,
      },
    ],
    shippingAddress: {
      fullName: "Customer",
      phone: "1234567890",
      street: "1 Handmade Lane",
      city: "Pune",
      state: "Maharashtra",
      postalCode: "411001",
      country: "India",
    },
    subtotal: 250,
    total: 250,
    orderType: "payment",
    paymentStatus: "paid",
    paymentProvider: "manual",
    status: "confirmed",
    paymentReceivedAt: new Date(),
  });

  await order.validate();
  assert.equal(order.paymentStatus, "paid");
  assert.equal(order.status, "confirmed");
  assert.ok(order.paymentReceivedAt instanceof Date);
});

test("notifications can reference product orders and their fulfillment statuses", async () => {
  const notification = new Notification({
    sourceKey: "order:507f1f77bcf86cd799439011:shipped",
    user: new mongoose.Types.ObjectId(),
    order: new mongoose.Types.ObjectId(),
    type: "order_status",
    status: "shipped",
    message: "Your order has shipped.",
  });

  await notification.validate();
  assert.equal(notification.type, "order_status");
  assert.equal(notification.status, "shipped");
});
