import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import asyncHandler from "../utils/asyncHandler.js";
import { validateCartInput } from "../utils/cartValidation.js";

async function buildCartResponse(cart) {
  const items = cart?.items || [];
  const productIds = items.map((item) => item.product);
  const products = await Product.find({ _id: { $in: productIds } })
    .select("name images price discountPrice availability stock orderMode")
    .lean();
  const productMap = new Map(
    products.map((product) => [product._id.toString(), product]),
  );
  const requestedQuantity = new Map();
  for (const item of items) {
    const productId = item.product.toString();
    requestedQuantity.set(
      productId,
      (requestedQuantity.get(productId) || 0) + item.quantity,
    );
  }

  return items.map((item) => {
    const productId = item.product.toString();
    const product = productMap.get(productId);
    return {
      productId,
      name: product?.name || "Unavailable product",
      image: product?.images?.[0] || "",
      price: product ? product.discountPrice ?? product.price : 0,
      quantity: item.quantity,
      selectedColor: item.selectedColor || "",
      selectedSize: item.selectedSize || "",
      orderMode: product?.orderMode || "payment",
      isUnavailable:
        !product ||
        product.availability === "out_of_stock" ||
        (product.availability === "available" &&
          product.stock < requestedQuantity.get(productId)),
    };
  });
}

export const getMyCart = asyncHandler(async (request, response) => {
  const cart = await Cart.findOne({ user: request.user._id }).lean();
  response.json({ items: await buildCartResponse(cart) });
});

export const updateMyCart = asyncHandler(async (request, response) => {
  const validation = validateCartInput(request.body);
  if (validation.error) {
    return response.status(400).json({ message: validation.error });
  }

  const productIds = [...new Set(validation.data.items.map((item) => item.product))];
  let products = [];
  if (productIds.length > 0) {
    products = await Product.find({ _id: { $in: productIds } })
      .select("availableColors size")
      .lean();
    if (products.length !== productIds.length) {
      return response.status(409).json({
        message: "A product in your bag is no longer available. Remove it and try again.",
      });
    }
  }

  const productMap = new Map(
    products.map((product) => [product._id.toString(), product]),
  );
  for (const item of validation.data.items) {
    const product = productMap.get(item.product);
    if (
      (product.availableColors || []).length > 0 &&
      (!item.selectedColor ||
        !product.availableColors.includes(item.selectedColor))
    ) {
      return response.status(400).json({
        message: "Choose an available colour for each product in your bag.",
      });
    }
    if (item.selectedSize && item.selectedSize !== product.size) {
      return response.status(400).json({
        message: "A selected size is no longer available.",
      });
    }
  }

  const cart = await Cart.findOneAndUpdate(
    { user: request.user._id },
    { $set: { items: validation.data.items } },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ).lean();
  response.json({ items: await buildCartResponse(cart) });
});

export const clearMyCart = asyncHandler(async (request, response) => {
  await Cart.findOneAndUpdate(
    { user: request.user._id },
    { $set: { items: [] } },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  response.json({ items: [] });
});
