import mongoose from "mongoose";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import asyncHandler from "../utils/asyncHandler.js";
import escapeRegex from "../utils/escapeRegex.js";

const sortOptions = {
  newest: { createdAt: -1 },
  "price-asc": { price: 1 },
  "price-desc": { price: -1 },
};

function parsePositiveInteger(value, defaultValue, maximum) {
  if (value === undefined) {
    return defaultValue;
  }

  if (!/^\d+$/.test(value)) {
    return null;
  }

  const number = Number(value);
  return number > 0 && number <= maximum ? number : null;
}

export const getProducts = asyncHandler(async (request, response) => {
  const search = String(request.query.search || "").trim();
  const categorySlug = String(request.query.category || "").trim();
  const sortBy = String(request.query.sort || "newest");
  const page = parsePositiveInteger(request.query.page, 1, 100000);
  const limit = parsePositiveInteger(request.query.limit, 12, 48);

  if (search.length > 100) {
    return response
      .status(400)
      .json({ message: "Search text must be 100 characters or fewer." });
  }

  if (categorySlug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categorySlug)) {
    return response.status(400).json({ message: "Invalid category filter." });
  }

  if (!Object.hasOwn(sortOptions, sortBy)) {
    return response.status(400).json({ message: "Invalid sort option." });
  }

  if (page === null || limit === null) {
    return response
      .status(400)
      .json({ message: "Page and limit must be positive whole numbers." });
  }

  const filter = {};
  const activeCategoryIds = await Category.find({ isActive: true })
    .select("_id")
    .lean();
  filter.category = { $in: activeCategoryIds.map((category) => category._id) };

  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: "i" };
  }

  if (categorySlug) {
    const category = await Category.findOne({
      slug: categorySlug,
      isActive: true,
    })
      .select("_id")
      .lean();

    if (!category) {
      return response.json({
        products: [],
        pagination: { page, limit, total: 0, pages: 0 },
      });
    }

    filter.category = category._id;
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate("category", "name slug")
      .sort(sortOptions[sortBy])
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  response.json({
    products,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

export const getProductById = asyncHandler(async (request, response) => {
  const { id } = request.params;

  if (!mongoose.isValidObjectId(id)) {
    return response.status(400).json({ message: "Invalid product ID." });
  }

  const product = await Product.findById(id)
    .populate({
      path: "category",
      select: "name slug",
      match: { isActive: true },
    })
    .lean();

  if (!product || !product.category) {
    return response.status(404).json({ message: "Product not found." });
  }

  response.json({ product });
});
