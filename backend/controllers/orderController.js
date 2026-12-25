import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import asyncHandler from "../utils/asyncHandler.js";
import { validateCheckoutInput } from "../utils/checkoutValidation.js";
import {
  getRazorpayCredentials,
  isValidRazorpaySignature,
} from "../utils/razorpay.js";
import formatOrderReference from "../utils/orderReference.js";

function createHttpError(statusCode, message, code) {
  return Object.assign(new Error(message), { statusCode, code, expose: true });
}

async function razorpayRequest(path, credentials, options = {}) {
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${credentials.keyId}:${credentials.keySecret}`,
        ).toString("base64")}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch (error) {
    console.error("Could not connect to Razorpay.", error);
    throw createHttpError(502, "Could not connect to the payment provider.");
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw createHttpError(502, "The payment provider returned an invalid response.");
  }
  if (!response.ok) {
    throw createHttpError(502, "The payment provider could not process this request.");
  }

  return data;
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
  const productIds = [...new Set(items.map((item) => item.productId))];
  const products = await Product.find({ _id: { $in: productIds } }).lean();
  const productMap = new Map(
    products.map((product) => [product._id.toString(), product]),
  );
  const requestedQuantity = new Map();
  for (const item of items) {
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
      product: product._id,
      name: product.name,
      quantity: item.quantity,
      unitPrice: unitPricePaise / 100,
      selectedColor: item.selectedColor,
      selectedSize: item.selectedSize,
    });
  }

  const shippingPaise = 0;
  const totalPaise = subtotalPaise + shippingPaise;
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) {
    throw createHttpError(400, "The order total is invalid.");
  }

  return {
    orderItems,
    subtotalPaise,
    shippingPaise,
    totalPaise,
    products,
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
    products,
  } = await buildOrderData(items, shippingAddress);

  if (
    products.some(
      (product) => (product.orderMode || "payment") !== "payment",
    )
  ) {
    return response.status(409).json({
      message: "This checkout contains items that require an admin request.",
    });
  }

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

export const createProductRequest = asyncHandler(async (request, response) => {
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
    products,
  } = await buildOrderData(items, shippingAddress);

  if (
    products.some(
      (product) => (product.orderMode || "payment") !== "request",
    )
  ) {
    return response.status(409).json({
      message: "This checkout contains items that require payment.",
    });
  }

  const order = await Order.create({
    user: request.user._id,
    items: orderItems,
    shippingAddress,
    subtotal: subtotalPaise / 100,
    shippingCost: shippingPaise / 100,
    total: totalPaise / 100,
    currency: "INR",
    orderType: "request",
    paymentStatus: "not_required",
  });

  response.status(201).json({
    orderId: order._id,
    orderReference: formatOrderReference(order._id),
    subtotal: order.subtotal,
    shippingCost: order.shippingCost,
    total: order.total,
    orderType: "request",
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
      products,
    } = await buildOrderData(items, shippingAddress);

    if (
      products.some(
        (product) => (product.orderMode || "payment") !== "payment",
      )
    ) {
      return response.status(409).json({
        message: "This checkout contains items that require an admin request.",
      });
    }

    const order = await Order.create({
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
      }).session(session);
      if (!currentOrder) {
        throw createHttpError(
          409,
          "This order has already been updated.",
          "ORDER_ALREADY_PROCESSED",
        );
      }

      for (const item of currentOrder.items) {
        const product = await Product.findById(item.product).session(session);
        if (!product) {
          throw createHttpError(
            409,
            "A product in this order is no longer available.",
            "INVENTORY_UNAVAILABLE",
          );
        }
        if (product.availability === "made_to_order") continue;
        const result = await Product.updateOne(
          {
            _id: item.product,
            availability: "available",
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { session },
        );
        if (result.modifiedCount !== 1) {
          throw createHttpError(
            409,
            `There is no longer enough stock for ${item.name}.`,
            "INVENTORY_UNAVAILABLE",
          );
        }
      }

      currentOrder.paymentStatus = "paid";
      currentOrder.status = "completed";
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
