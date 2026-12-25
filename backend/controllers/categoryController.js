import Category from "../models/Category.js";
import asyncHandler from "../utils/asyncHandler.js";

export const getCategories = asyncHandler(async (_request, response) => {
  const categories = await Category.find({ isActive: true })
    .select("name slug description")
    .sort({ name: 1 })
    .lean();

  response.json({ categories });
});
