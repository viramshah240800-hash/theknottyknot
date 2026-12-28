import Cart from "../models/Cart.js";
import BraceletStyle from "../models/BraceletStyle.js";
import Charm from "../models/Charm.js";
import Product from "../models/Product.js";
import asyncHandler from "../utils/asyncHandler.js";
import braceletPricing from "../utils/braceletPricing.js";
import { builtInBraceletStyle } from "../utils/braceletBase.js";
import { validateCartInput } from "../utils/cartValidation.js";

async function buildCartResponse(cart) {
  const items = cart?.items || [];
  const productItems = items.filter((item) => item.kind !== "bracelet");
  const braceletItems = items.filter((item) => item.kind === "bracelet");
  const productIds = productItems.map((item) => item.product);
  const styleIds = braceletItems
    .map((item) => item.bracelet.style.toString())
    .filter((styleId) => styleId !== builtInBraceletStyle._id);
  const charmIds = braceletItems.flatMap((item) =>
    item.bracelet.charms.map((charm) => charm.charm),
  );
  const [products, styles, charms] = await Promise.all([
    Product.find({ _id: { $in: productIds } })
      .select("name images price discountPrice availability stock")
      .lean(),
    BraceletStyle.find({
      _id: { $in: styleIds },
      isActive: true,
      name: /^reguler$/i,
    })
      .select("name image isActive")
      .lean(),
    Charm.find({ _id: { $in: charmIds }, isActive: true })
      .select("name isActive")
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
    const productId = item.product.toString();
    requestedQuantity.set(
      productId,
      (requestedQuantity.get(productId) || 0) + item.quantity,
    );
  }

  return items.map((item) => {
    if (item.kind === "bracelet") {
      const styleId = item.bracelet.style.toString();
      const style =
        styleId === builtInBraceletStyle._id
          ? builtInBraceletStyle
          : styleMap.get(styleId);
      const selectedCharms = item.bracelet.charms.map((entry) =>
        charmMap.get(entry.charm.toString()),
      );
      const isUnavailable =
        !style ||
        selectedCharms.some((charm) => !charm) ||
        (styleId !== builtInBraceletStyle._id && !style.isActive);
      const charmIds = item.bracelet.charms.map((entry) =>
        entry.charm.toString(),
      );
      const hasPositions = item.bracelet.charms.every(
        (entry) => Number.isFinite(entry.x) && Number.isFinite(entry.y),
      );
      const bracelet = {
        styleId,
        charmIds,
        charmPositions: hasPositions
          ? item.bracelet.charms.map(({ x, y }) => ({ x, y }))
          : [],
        wristSize: item.bracelet.wristSize || "",
        notes: item.bracelet.notes || "",
        charmNames: selectedCharms.filter(Boolean).map((charm) => charm.name),
      };
      return {
        kind: "bracelet",
        braceletId: JSON.stringify({
          styleId: bracelet.styleId,
          charmIds: bracelet.charmIds,
          charmPositions: bracelet.charmPositions,
          wristSize: bracelet.wristSize,
          notes: bracelet.notes,
        }),
        bracelet,
        name: style ? `${style.name} custom bracelet` : "Unavailable bracelet",
        image: style?.image || "",
        price:
          braceletPricing.basePrice +
          Math.max(0, charmIds.length - braceletPricing.includedCharms) *
            braceletPricing.extraCharmPrice,
        quantity: item.quantity,
        selectedColor: "",
        selectedSize: "",
        isUnavailable,
      };
    }

    const productId = item.product.toString();
    const product = productMap.get(productId);
    return {
      kind: "product",
      productId,
      name: product?.name || "Unavailable product",
      image: product?.images?.[0] || "",
      price: product ? product.discountPrice ?? product.price : 0,
      quantity: item.quantity,
      selectedColor: item.selectedColor || "",
      selectedSize: item.selectedSize || "",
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

  const productItems = validation.data.items.filter(
    (item) => item.kind !== "bracelet",
  );
  const braceletItems = validation.data.items.filter(
    (item) => item.kind === "bracelet",
  );
  const productIds = [...new Set(productItems.map((item) => item.product))];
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
  for (const item of productItems) {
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

  const customStyleIds = [
    ...new Set(
      braceletItems
        .map((item) => item.bracelet.style)
        .filter((styleId) => styleId !== builtInBraceletStyle._id),
    ),
  ];
  const selectedCharmIds = [
    ...new Set(
      braceletItems.flatMap((item) =>
        item.bracelet.charms.map((charm) => charm.charm),
      ),
    ),
  ];
  const [styles, charms] = await Promise.all([
    BraceletStyle.find({
      _id: { $in: customStyleIds },
      isActive: true,
      name: /^reguler$/i,
    })
      .select("_id")
      .lean(),
    Charm.find({ _id: { $in: selectedCharmIds }, isActive: true })
      .select("_id")
      .lean(),
  ]);
  if (
    styles.length !== customStyleIds.length ||
    charms.length !== selectedCharmIds.length
  ) {
    return response.status(409).json({
      message: "A bracelet style or charm in your bag is no longer available.",
    });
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
