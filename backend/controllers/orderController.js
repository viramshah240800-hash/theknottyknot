import mongoose from "mongoose";
import BraceletStyle from "../models/BraceletStyle.js";
import Charm from "../models/Charm.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import asyncHandler from "../utils/asyncHandler.js";
import { builtInBraceletStyle } from "../utils/braceletBase.js";
import { createBraceletOrderSnapshot } from "../utils/braceletOrderSnapshot.js";
import { validateCheckoutInput } from "../utils/checkoutValidation.js";
import { reserveOrderInventory } from "../utils/orderInventory.js";
import { calculateOrderTotals } from "../utils/orderPricing.js";
import {
  getRazorpayCredentials,
  isValidRazorpaySignature,
  razorpayRequest,
} from "../utils/razorpay.js";
import formatOrderReference from "../utils/orderReference.js";

function createHttpError(statusCode, message, code) {
  return Object.assign(new Error(message), { statusCode, code, expose: true });
}

function getCredentialsOrError(response) {
  const credentials = getRazorpayCredentials();
  if (!credentials) {
    response.status(503).json({
      code: "PAYMENT_NOT_CONFIGURED",
      message: "Online payment is not configured yet. Please try again later.",
    });
    return null;
  }
  return credentials;
}

async function buildOrderData(items, shippingAddress) {
  const productItems = items.filter((item) => item.kind !== "bracelet");
  const braceletItems = items.filter((item) => item.kind === "bracelet");
  const productIds = [...new Set(productItems.map((item) => item.productId))];
  const styleIds = [
    ...new Set(
      braceletItems
        .map((item) => item.bracelet.styleId)
        .filter((styleId) => styleId !== builtInBraceletStyle._id),
    ),
  ];
  const charmIds = [
    ...new Set(
      braceletItems.flatMap((item) => item.bracelet.charmIds),
    ),
  ];
  const [products, styles, charms] = await Promise.all([
    Product.find({ _id: { $in: productIds } }).lean(),
    BraceletStyle.find({
      _id: { $in: styleIds },
      isActive: true,
      name: /^reguler$/i,
    }).lean(),
    Charm.find({ _id: { $in: charmIds }, isActive: true })
      .select("name image")
      .lean(),
  ]);
  const productMap = new Map(
    products.map((product) => [product._id.toString(), product]),
  );
  const styleMap = new Map(
    styles.map((style) => [style._id.toString(), style]),
  );
  const charmMap = new Map(
    charms.map((charm) => [charm._id.toString(), charm]),
  );
  const requestedQuantity = new Map();
  for (const item of productItems) {
    requestedQuantity.set(
      item.productId,
      (requestedQuantity.get(item.productId) || 0) + item.quantity,
    );
  }

  const orderItems = [];
  let subtotalPaise = 0;
  for (const [productId, quantity] of requestedQuantity) {
    const product = productMap.get(productId);
    if (!product || product.availability === "out_of_stock") {
      throw createHttpError(
        409,
        "One of the products in your bag is no longer available.",
      );
    }

    if (product.availability !== "made_to_order" && product.stock < quantity) {
      throw createHttpError(
        409,
        `${product.name} does not have enough stock for this quantity.`,
      );
    }
  }

  for (const item of items) {
    if (item.kind === "bracelet") {
      const style =
        item.bracelet.styleId === builtInBraceletStyle._id
          ? builtInBraceletStyle
          : styleMap.get(item.bracelet.styleId);
      const selectedCharms = item.bracelet.charmIds.map((charmId) =>
        charmMap.get(charmId),
      );
      if (!style || selectedCharms.some((charm) => !charm)) {
        throw createHttpError(
          409,
          "A bracelet style or charm in your bag is no longer available.",
        );
      }

      const snapshot = createBraceletOrderSnapshot(
        style,
        selectedCharms,
        item.bracelet.charmIds,
        item.bracelet.charmPositions,
      );
      const unitPricePaise = Math.round(snapshot.totalPrice * 100);
      subtotalPaise += unitPricePaise * item.quantity;
      if (!Number.isSafeInteger(subtotalPaise)) {
        throw createHttpError(400, "The order total is invalid.");
      }
      orderItems.push({
        kind: "bracelet",
        name: `${style.name} custom bracelet`,
        quantity: item.quantity,
        unitPrice: unitPricePaise / 100,
        bracelet: {
          ...snapshot,
          wristSize: item.bracelet.wristSize,
          notes: item.bracelet.notes,
        },
      });
      continue;
    }

    const product = productMap.get(item.productId);
    if (
      (product.availableColors || []).length > 0 &&
      (!item.selectedColor ||
        !(product.availableColors || []).includes(item.selectedColor))
    ) {
      throw createHttpError(
        400,
        `Choose an available colour for ${product.name}.`,
      );
    }

    if (item.selectedSize && item.selectedSize !== product.size) {
      throw createHttpError(
        400,
        `The selected size for ${product.name} is no longer available.`,
      );
    }

    const unitPricePaise = Math.round(
      (product.discountPrice ?? product.price) * 100,
    );
    if (!Number.isSafeInteger(unitPricePaise)) {
      throw createHttpError(
        400,
        `The price for ${product.name} is invalid.`,
      );
    }
    subtotalPaise += unitPricePaise * item.quantity;
    if (!Number.isSafeInteger(subtotalPaise)) {
      throw createHttpError(400, "The order total is invalid.");
    }
    orderItems.push({
      kind: "product",
      product: product._id,
      name: product.name,
      quantity: item.quantity,
      unitPrice: unitPricePaise / 100,
      selectedColor: item.selectedColor,
      selectedSize: item.selectedSize,
    });
  }

  const { shippingPaise, totalPaise } = calculateOrderTotals(subtotalPaise);
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) {
    throw createHttpError(400, "The order total is invalid.");
  }

  return {
    orderItems,
    subtotalPaise,
    shippingPaise,
    totalPaise,
  };
}

export const createRazorpayOrder = asyncHandler(async (request, response) => {
  const credentials = getCredentialsOrError(response);
  if (!credentials) return;

  const validation = validateCheckoutInput(request.body);
  if (validation.error) {
    return response.status(400).json({ message: validation.error });
  }

  const { items, shippingAddress } = validation.data;
  const {
    orderItems,
    subtotalPaise,
    shippingPaise,
    totalPaise,
  } = await buildOrderData(items, shippingAddress);

  const gatewayOrder = await razorpayRequest("/orders", credentials, {
    method: "POST",
    body: JSON.stringify({
      amount: totalPaise,
      currency: "INR",
      receipt: `tkk-${new mongoose.Types.ObjectId().toString()}`,
      notes: { userId: request.user._id.toString() },
    }),
  });
  if (
    typeof gatewayOrder.id !== "string" ||
    gatewayOrder.amount !== totalPaise ||
    gatewayOrder.currency !== "INR"
  ) {
    throw createHttpError(502, "The payment provider returned an invalid order.");
  }

  const order = await Order.create({
    user: request.user._id,
    items: orderItems,
    shippingAddress,
    subtotal: subtotalPaise / 100,
    shippingCost: shippingPaise / 100,
    total: totalPaise / 100,
    currency: "INR",
    paymentStatus: "pending",
    paymentProvider: "razorpay",
    razorpayOrderId: gatewayOrder.id,
    orderType: "payment",
  });

  response.status(201).json({
    orderId: order._id,
    orderReference: formatOrderReference(order._id),
    razorpayOrderId: gatewayOrder.id,
    amount: gatewayOrder.amount,
    currency: gatewayOrder.currency,
    keyId: credentials.keyId,
    subtotal: order.subtotal,
    shippingCost: order.shippingCost,
    total: order.total,
  });
});

export const createManualPaidProductOrder = asyncHandler(
  async (request, response) => {
    if (getRazorpayCredentials()) {
      return response.status(409).json({
        message:
          "Online payments are enabled. Complete checkout through the payment provider.",
      });
    }

    const validation = validateCheckoutInput(request.body);
    if (validation.error) {
      return response.status(400).json({ message: validation.error });
    }

    const { items, shippingAddress } = validation.data;
    const {
      orderItems,
      subtotalPaise,
      shippingPaise,
      totalPaise,
    } = await buildOrderData(items, shippingAddress);

    const session = await mongoose.startSession();
    let order;
    try {
      await session.withTransaction(async () => {
        order = new Order({
          user: request.user._id,
          items: orderItems,
          shippingAddress,
          subtotal: subtotalPaise / 100,
          shippingCost: shippingPaise / 100,
          total: totalPaise / 100,
          currency: "INR",
          status: "confirmed",
          paymentStatus: "paid",
          paymentProvider: "manual",
          paymentReceivedAt: new Date(),
          orderType: "payment",
        });
        await reserveOrderInventory(order, session);
        await order.save({ session });
      });
    } finally {
      await session.endSession();
    }

    response.status(201).json({
      orderId: order._id,
      orderReference: formatOrderReference(order._id),
      subtotal: order.subtotal,
      shippingCost: order.shippingCost,
      total: order.total,
      orderType: order.orderType,
      paymentStatus: order.paymentStatus,
      paymentProvider: order.paymentProvider,
    });
  },
);

export const verifyRazorpayPayment = asyncHandler(async (request, response) => {
  const credentials = getCredentialsOrError(response);
  if (!credentials) return;

  const {
    orderId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  } = request.body || {};
  if (
    !mongoose.isValidObjectId(orderId) ||
    typeof razorpayOrderId !== "string" ||
    typeof razorpayPaymentId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(razorpayPaymentId)
  ) {
    return response.status(400).json({ message: "Payment details are invalid." });
  }

  const order = await Order.findOne({
    _id: orderId,
    user: request.user._id,
  });
  if (!order) {
    return response.status(404).json({ message: "Order not found." });
  }

  if (order.status === "cancelled" || order.cancellationRequestedAt) {
    return response.status(409).json({
      message: "This order is being cancelled and cannot accept payment.",
    });
  }

  if (
    !isValidRazorpaySignature(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      credentials.keySecret,
    ) ||
    razorpayOrderId !== order.razorpayOrderId
  ) {
    return response.status(400).json({ message: "Payment verification failed." });
  }

  if (order.paymentStatus === "paid") {
    if (order.razorpayPaymentId === razorpayPaymentId) {
      return response.json({ orderId: order._id, paymentStatus: "paid" });
    }
    return response.status(409).json({
      message: "This order has already been paid with a different payment.",
    });
  }

  if (order.paymentStatus !== "pending") {
    return response.status(409).json({ message: "This order is not awaiting payment." });
  }

  let payment = await razorpayRequest(
    `/payments/${encodeURIComponent(razorpayPaymentId)}`,
    credentials,
  );
  if (
    payment.order_id !== order.razorpayOrderId ||
    payment.amount !== Math.round(order.total * 100) ||
    payment.currency !== "INR"
  ) {
    return response.status(400).json({
      message: "The payment does not match this order.",
    });
  }

  if (payment.status === "authorized") {
    payment = await razorpayRequest(
      `/payments/${encodeURIComponent(razorpayPaymentId)}/capture`,
      credentials,
      {
        method: "POST",
        body: JSON.stringify({
          amount: Math.round(order.total * 100),
          currency: "INR",
        }),
      },
    );
  }
  if (payment.status !== "captured") {
    return response.status(409).json({
      message: "The payment has not been captured. Please contact support if charged.",
    });
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const currentOrder = await Order.findOne({
        _id: order._id,
        paymentStatus: "pending",
        status: { $ne: "cancelled" },
      }).session(session);
      if (!currentOrder) {
        throw createHttpError(
          409,
          "This order has already been updated.",
          "ORDER_ALREADY_PROCESSED",
        );
      }

      await reserveOrderInventory(currentOrder, session);
      currentOrder.paymentStatus = "paid";
      currentOrder.status = "confirmed";
      currentOrder.razorpayPaymentId = razorpayPaymentId;
      currentOrder.paymentCapturedAt = new Date();
      await currentOrder.save({ session });
    });
  } catch (verificationError) {
    if (verificationError.code === "ORDER_ALREADY_PROCESSED") {
      const currentOrder = await Order.findById(order._id).lean();
      if (
        currentOrder?.paymentStatus === "paid" &&
        currentOrder.razorpayPaymentId === razorpayPaymentId
      ) {
        return response.json({ orderId: order._id, paymentStatus: "paid" });
      }
      return response.status(409).json({
        message: "This order has already been updated.",
      });
    }

    if (verificationError.code === "INVENTORY_UNAVAILABLE") {
      try {
        await razorpayRequest(
          `/payments/${encodeURIComponent(razorpayPaymentId)}/refund`,
          credentials,
          {
            method: "POST",
            body: JSON.stringify({
              amount: Math.round(order.total * 100),
              notes: { reason: "Unable to reserve inventory" },
            }),
          },
        );
        order.paymentStatus = "refunded";
        order.status = "cancelled";
        order.razorpayPaymentId = razorpayPaymentId;
        order.paymentRefundedAt = new Date();
        await order.save();
        return response.status(409).json({
          message:
            "The item became unavailable during payment. A full refund has been initiated.",
        });
      } catch (refundError) {
        console.error(
          `Could not refund captured payment for order ${order._id}.`,
          refundError,
        );
        order.paymentStatus = "paid";
        order.razorpayPaymentId = razorpayPaymentId;
        order.paymentCapturedAt = new Date();
        await order.save();
        return response.status(502).json({
          message:
            "Payment was captured, but inventory could not be reserved or refunded. Contact support with your order ID.",
        });
      }
    }

    throw verificationError;
  } finally {
    await session.endSession();
  }

  response.json({ orderId: order._id, paymentStatus: "paid" });
});

export const getMyOrders = asyncHandler(async (request, response) => {
  const orders = await Order.find({ user: request.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  response.json({
    orders: orders.map((order) => ({
      ...order,
      orderReference: formatOrderReference(order._id),
    })),
  });
});

export const getMyOrder = asyncHandler(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Invalid order ID." });
  }

  const order = await Order.findOne({
    _id: request.params.id,
    user: request.user._id,
  }).lean();
  if (!order) {
    return response.status(404).json({ message: "Order not found." });
  }

  response.json({
    order: {
      ...order,
      orderReference: formatOrderReference(order._id),
    },
  });
});
