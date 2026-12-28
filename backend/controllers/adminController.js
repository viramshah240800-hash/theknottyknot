import mongoose from "mongoose";
import Category from "../models/Category.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import asyncHandler from "../utils/asyncHandler.js";
import escapeRegex from "../utils/escapeRegex.js";
import {
  validateAdminPageInput,
  validateCategoryInput,
  validateProductInput,
} from "../utils/adminValidation.js";
import {
  isSupportedImage,
  storeProductImage,
} from "../utils/imageStorage.js";
import {
  buildDashboardSalesTrend,
  buildOrderStatusTotals,
  parseDashboardSalesRange,
} from "../utils/dashboardAnalytics.js";
import {
  parseAdminReportRange,
  sumOrderValuePaise,
  toCsvRow,
} from "../utils/adminReport.js";
import formatOrderReference from "../utils/orderReference.js";

const LOW_STOCK_THRESHOLD = 5;
const INVENTORY_ALERT_LIMIT = 8;

function parseId(id, label, response) {
  if (!mongoose.isValidObjectId(id)) {
    response.status(400).json({ message: `Invalid ${label} ID.` });
    return false;
  }

  return true;
}

async function findActiveCategory(categoryId) {
  return Category.findOne({ _id: categoryId, isActive: true })
    .select("_id")
    .lean();
}

export const getDashboard = asyncHandler(async (request, response) => {
  const now = new Date();
  const rangeResult = parseDashboardSalesRange(
    request.query.salesRange || "all_time",
    now,
  );
  if (rangeResult.error) {
    return response.status(400).json({ message: rangeResult.error });
  }
  const { range, from, groupFormat } = rangeResult.data;
  const salesDateMatch = {
    createdAt: { ...(from ? { $gte: from } : {}), $lt: now },
  };
  const inventoryAlertFilter = {
    $or: [
      { availability: "out_of_stock" },
      {
        availability: { $ne: "made_to_order" },
        stock: { $lte: LOW_STOCK_THRESHOLD },
      },
    ],
  };
  const outOfStockFilter = {
    $or: [
      { availability: "out_of_stock" },
      {
        availability: { $ne: "made_to_order" },
        stock: 0,
      },
    ],
  };
  const lowStockFilter = {
    availability: { $nin: ["out_of_stock", "made_to_order"] },
    stock: { $gt: 0, $lte: LOW_STOCK_THRESHOLD },
  };
  const [
    totalSales,
    totalOrderValue,
    totalOrders,
    totalCustomers,
    pendingOrders,
    activeOrders,
    completedOrders,
    totalProducts,
    totalCategories,
    outOfStockCount,
    lowStockCount,
    inventoryAlerts,
    [analytics = { monthly: [], statuses: [] }],
  ] = await Promise.all([
    Order.aggregate([
      {
        $match: {
          orderType: "payment",
          paymentStatus: "paid",
          ...salesDateMatch,
        },
      },
      { $group: { _id: null, amount: { $sum: "$total" } } },
    ]),
    Order.aggregate([
      {
        $match: {
          orderType: "payment",
          ...salesDateMatch,
          $or: [
            { paymentStatus: "paid" },
            {
              paymentProvider: "manual",
              paymentStatus: "pending",
              status: { $ne: "cancelled" },
            },
          ],
        },
      },
      { $group: { _id: null, amount: { $sum: "$total" } } },
    ]),
    Order.countDocuments({ orderType: { $ne: "demo" } }),
    User.countDocuments({ role: "customer" }),
    Order.countDocuments({
      orderType: { $ne: "demo" },
      status: "pending",
    }),
    Order.countDocuments({
      orderType: { $ne: "demo" },
      status: { $nin: ["completed", "cancelled"] },
    }),
    Order.countDocuments({
      orderType: "payment",
      $or: [{ paymentStatus: "paid" }, { paymentProvider: "manual" }],
      status: { $in: ["completed", "delivered"] },
    }),
    Product.countDocuments(),
    Category.countDocuments(),
    Product.countDocuments(outOfStockFilter),
    Product.countDocuments(lowStockFilter),
    Product.aggregate([
      { $match: inventoryAlertFilter },
      {
        $addFields: {
          inventoryAlertPriority: {
            $cond: [
              {
                $or: [
                  { $eq: ["$availability", "out_of_stock"] },
                  {
                    $and: [
                      { $ne: ["$availability", "made_to_order"] },
                      { $eq: ["$stock", 0] },
                    ],
                  },
                ],
              },
              0,
              1,
            ],
          },
        },
      },
      { $sort: { inventoryAlertPriority: 1, stock: 1, name: 1 } },
      { $limit: INVENTORY_ALERT_LIMIT },
      { $project: { name: 1, stock: 1, availability: 1 } },
    ]),
    Order.aggregate([
      { $match: { orderType: { $ne: "demo" } } },
      {
        $facet: {
          monthly: [
            {
              $match: salesDateMatch,
            },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: groupFormat,
                    date: "$createdAt",
                    timezone: "UTC",
                  },
                },
                sales: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$orderType", "payment"] },
                          { $eq: ["$paymentStatus", "paid"] },
                        ],
                      },
                      "$total",
                      0,
                    ],
                  },
                },
                orders: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$orderType", "payment"] },
                          { $eq: ["$paymentStatus", "paid"] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          statuses: [
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 },
              },
            },
          ],
        },
      },
    ]),
  ]);

  response.json({
    stats: {
      totalSales: totalSales[0]?.amount || 0,
      totalOrderValue: totalOrderValue[0]?.amount || 0,
      totalOrders,
      totalCustomers,
      pendingOrders,
      activeOrders,
      completedOrders,
      totalProducts,
      totalCategories,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      inventoryAlertCount: outOfStockCount + lowStockCount,
      outOfStockCount,
      lowStockCount,
      inventoryAlerts,
      monthlySales: buildDashboardSalesTrend(
        analytics.monthly,
        range,
        now,
      ),
      orderStatuses: buildOrderStatusTotals(analytics.statuses),
    },
  });
});

export const getAdminReport = asyncHandler(async (request, response) => {
  const range = parseAdminReportRange(request.query, new Date());
  if (range.error) {
    return response.status(400).json({ message: range.error });
  }

  const { from, to, endExclusive } = range.data;
  const createdAt = { $gte: from, $lt: endExclusive };
  const loadedOrders = await Order.find({ createdAt })
    .populate("user", "name email mobile")
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  const orders = loadedOrders.filter((order) => order.orderType !== "demo");

  const paidOrders = orders.filter(
    (order) => order.orderType === "payment" && order.paymentStatus === "paid",
  );
  const totalSalesPaise = paidOrders.reduce(
    (sum, order) => sum + Math.round(order.total * 100),
    0,
  );
  const totalOrderValuePaise = sumOrderValuePaise(orders);
  const completedOrders = orders.filter(
    (order) =>
      order.orderType === "payment" &&
      order.paymentStatus === "paid" &&
      ["completed", "delivered"].includes(order.status),
  ).length;
  const reportPeriod =
    request.query.salesRange === "all_time"
      ? ["Report period (UTC)", "All time"]
      : [
          "Report period (UTC)",
          from.toISOString().slice(0, 10),
          "through",
          to.toISOString().slice(0, 10),
        ];

  const csvRows = [
    ["The Knotty Knot — Sales and Order Report"],
    reportPeriod,
    ["Total sales collected (paid orders)", (totalSalesPaise / 100).toFixed(2)],
    ["Order value (paid and pending manual orders)", (totalOrderValuePaise / 100).toFixed(2)],
    ["Orders", orders.length],
    ["Completed paid orders", completedOrders],
    [],
    ["ORDERS"],
    [
      "Order reference",
      "Created at (UTC)",
      "Customer",
      "Email",
      "Mobile",
      "Status",
      "Order type",
      "Payment status",
      "Items (name, quantity, unit price, options)",
      "Subtotal",
      "Shipping cost",
      "Total",
      "Currency",
      "Coupon code",
      "Payment provider",
      "Payment received at (UTC)",
      "Payment captured at (UTC)",
      "Payment refunded at (UTC)",
      "Shipping address",
      "Razorpay order ID",
      "Razorpay payment ID",
    ],
    ...orders.map((order) => [
      formatOrderReference(order._id),
      order.createdAt,
      order.user?.name,
      order.user?.email,
      order.user?.mobile,
      order.status,
      order.orderType,
      order.paymentStatus,
      (order.items || [])
        .map((item) => {
          const options = [
            item.product && `Product ID: ${item.product}`,
            item.selectedColor && `Colour: ${item.selectedColor}`,
            item.selectedSize && `Size: ${item.selectedSize}`,
            item.bracelet?.braceletStyle &&
              `Bracelet style: ${item.bracelet.braceletStyle.name}`,
            item.bracelet?.charms?.length &&
              `Charms: ${item.bracelet.charms.map((charm) => charm.name).join(", ")}`,
            item.bracelet?.wristSize &&
              `Wrist size: ${item.bracelet.wristSize}`,
          ].filter(Boolean);
          return [
            `${item.name} × ${item.quantity}`,
            `INR ${Number(item.unitPrice).toFixed(2)} each`,
            ...options,
          ].join(" · ");
        })
        .join("\n"),
      order.subtotal,
      order.shippingCost,
      order.total,
      order.currency,
      order.couponCode,
      order.paymentProvider,
      order.paymentReceivedAt,
      order.paymentCapturedAt,
      order.paymentRefundedAt,
      [
        order.shippingAddress?.fullName,
        order.shippingAddress?.phone,
        order.shippingAddress?.street,
        order.shippingAddress?.city,
        order.shippingAddress?.state,
        order.shippingAddress?.postalCode,
        order.shippingAddress?.country,
      ]
        .filter(Boolean)
        .join(", "),
      order.razorpayOrderId,
      order.razorpayPaymentId,
    ]),
  ];

  const filename = `knotty-knot-report-${from
    .toISOString()
    .slice(0, 10)}-to-${to.toISOString().slice(0, 10)}.csv`;
  response
    .status(200)
    .set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    })
    .send(`\uFEFF${csvRows.map(toCsvRow).join("\r\n")}`);
});

export const getAdminProducts = asyncHandler(async (request, response) => {
  const validation = validateAdminPageInput(request.query);

  if (validation.error) {
    return response.status(400).json({ message: validation.error });
  }

  const { page, limit, search } = validation.data;
  const filter = search
    ? { name: { $regex: escapeRegex(search), $options: "i" } }
    : {};

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate("category", "name slug")
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  response.json({
    products,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const createProduct = asyncHandler(async (request, response) => {
  const validation = validateProductInput(request.body);

  if (validation.error) {
    return response.status(400).json({ message: validation.error });
  }

  if (!(await findActiveCategory(validation.data.category))) {
    return response.status(400).json({
      message: "Choose an active category for this product.",
    });
  }

  const product = await Product.create(validation.data);
  await product.populate("category", "name slug");
  response.status(201).json({ product });
});

export const updateProduct = asyncHandler(async (request, response) => {
  if (!parseId(request.params.id, "product", response)) {
    return;
  }

  const validation = validateProductInput(request.body);

  if (validation.error) {
    return response.status(400).json({ message: validation.error });
  }

  if (!(await findActiveCategory(validation.data.category))) {
    return response.status(400).json({
      message: "Choose an active category for this product.",
    });
  }

  const product = await Product.findById(request.params.id);

  if (!product) {
    return response.status(404).json({ message: "Product not found." });
  }

  product.set(validation.data);
  await product.save();
  await product.populate("category", "name slug");
  response.json({ product });
});

export const deleteProduct = asyncHandler(async (request, response) => {
  if (!parseId(request.params.id, "product", response)) {
    return;
  }

  const session = await mongoose.startSession();
  let product;
  let hasActiveOrders = false;
  try {
    await session.withTransaction(async () => {
      hasActiveOrders = Boolean(
        await Order.exists({
          status: { $in: ["confirmed", "processing"] },
          "items.product": request.params.id,
        }).session(session),
      );
      if (hasActiveOrders) {
        return;
      }

      product = await Product.findByIdAndDelete(request.params.id).session(
        session,
      );
    });
  } finally {
    await session.endSession();
  }

  if (hasActiveOrders) {
    return response.status(409).json({
      message:
        "This product is referenced by an active order. Complete or cancel the order before deleting it.",
    });
  }

  if (!product) {
    return response.status(404).json({ message: "Product not found." });
  }

  response.json({ message: "Product deleted." });
});

export const getAdminCategories = asyncHandler(async (_request, response) => {
  const categories = await Category.find().sort({ name: 1 }).lean();
  response.json({ categories });
});

export const createCategory = asyncHandler(async (request, response) => {
  const validation = validateCategoryInput(request.body);

  if (validation.error) {
    return response.status(400).json({ message: validation.error });
  }

  const category = await Category.create(validation.data);
  response.status(201).json({ category });
});

export const updateCategory = asyncHandler(async (request, response) => {
  if (!parseId(request.params.id, "category", response)) {
    return;
  }

  const validation = validateCategoryInput(request.body);

  if (validation.error) {
    return response.status(400).json({ message: validation.error });
  }

  const category = await Category.findById(request.params.id);

  if (!category) {
    return response.status(404).json({ message: "Category not found." });
  }

  category.set(validation.data);
  await category.save();
  response.json({ category });
});

export const deleteCategory = asyncHandler(async (request, response) => {
  if (!parseId(request.params.id, "category", response)) {
    return;
  }

  const category = await Category.findById(request.params.id);

  if (!category) {
    return response.status(404).json({ message: "Category not found." });
  }

  if (await Product.exists({ category: category._id })) {
    return response.status(409).json({
      message:
        "This category is used by products. Move or delete those products before removing it.",
    });
  }

  await category.deleteOne();
  response.json({ message: "Category deleted." });
});

export const uploadProductImages = asyncHandler(async (request, response) => {
  const files = request.files || [];

  if (files.length === 0) {
    return response.status(400).json({ message: "Choose at least one image." });
  }

  if (files.some((file) => !isSupportedImage(file))) {
    return response.status(400).json({
      message: "One or more files are not valid JPEG, PNG, or WebP images.",
    });
  }

  const images = await Promise.all(files.map(storeProductImage));

  response.status(201).json({ images });
});
