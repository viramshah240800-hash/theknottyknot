import { isValidImageUrl } from "./imageUrl.js";

const availabilityOptions = new Set([
  "available",
  "out_of_stock",
  "made_to_order",
]);
const orderModeOptions = new Set(["payment", "request"]);
const objectIdPattern = /^[a-f\d]{24}$/i;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value, maximumLength) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maximumLength &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
  );
}

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function validateProductInput(input) {
  if (!isRecord(input)) {
    return { error: "Provide product details." };
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  const size = typeof input.size === "string" ? input.size.trim() : "";
  const images = input.images;
  const colors = input.availableColors;
  const price = input.price;
  const discountPrice = input.discountPrice ?? null;
  const stock = input.stock;
  const orderMode = input.orderMode ?? "payment";

  if (!cleanText(name, 160)) {
    return { error: "Product name is required and must be 160 characters or fewer." };
  }

  if (!cleanText(description, 5000)) {
    return { error: "Product description is required and must be 5,000 characters or fewer." };
  }

  if (
    !Array.isArray(images) ||
    images.length < 1 ||
    images.length > 8 ||
    images.some((image) => !isValidImageUrl(image))
  ) {
    return {
      error: "Add between 1 and 8 valid product image URLs.",
    };
  }

  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
    return { error: "Enter a valid product price." };
  }

  if (
    discountPrice !== null &&
    (typeof discountPrice !== "number" ||
      !Number.isFinite(discountPrice) ||
      discountPrice < 0 ||
      discountPrice >= price)
  ) {
    return {
      error: "Discount price must be a non-negative number lower than the regular price.",
    };
  }

  if (!objectIdPattern.test(input.category || "")) {
    return { error: "Choose a valid product category." };
  }

  if (
    !Array.isArray(colors) ||
    colors.length > 20 ||
    colors.some((color) => !cleanText(color, 40))
  ) {
    return { error: "Add up to 20 valid available colours." };
  }

  if (size.length > 80 || /[\u0000-\u001f]/.test(size)) {
    return { error: "Product size must be 80 characters or fewer." };
  }

  if (input.size !== undefined && typeof input.size !== "string") {
    return { error: "Product size must be text." };
  }

  if (!Number.isSafeInteger(stock) || stock < 0) {
    return { error: "Stock must be a whole number of zero or more." };
  }

  if (!availabilityOptions.has(input.availability)) {
    return { error: "Choose a valid product availability status." };
  }

  if (!orderModeOptions.has(orderMode)) {
    return { error: "Choose a valid product order mode." };
  }

  return {
    data: {
      name,
      description,
      images: images.map((image) => image.trim()),
      price,
      discountPrice,
      category: input.category,
      availableColors: colors.map((color) => color.trim()),
      size,
      stock,
      availability: input.availability,
      orderMode,
    },
  };
}

export function validateCategoryInput(input) {
  if (!isRecord(input)) {
    return { error: "Provide category details." };
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  if (
    input.description !== undefined &&
    typeof input.description !== "string"
  ) {
    return { error: "Category description must be text." };
  }

  if (input.slug !== undefined && typeof input.slug !== "string") {
    return { error: "Category URL slug must be text." };
  }

  const slugSource =
    typeof input.slug === "string" && input.slug.trim()
      ? input.slug.trim()
      : name;
  const slug = slugify(slugSource);

  if (!cleanText(name, 80)) {
    return { error: "Category name is required and must be 80 characters or fewer." };
  }

  if (description.length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(description)) {
    return { error: "Category description must be 500 characters or fewer." };
  }

  if (!slug || slug.length > 80) {
    return { error: "Enter a category name that can be used to create a URL slug." };
  }

  if (input.isActive !== undefined && typeof input.isActive !== "boolean") {
    return { error: "Category active status must be true or false." };
  }

  return {
    data: {
      name,
      slug,
      description,
      isActive: input.isActive ?? true,
    },
  };
}

export function validateAdminPageInput(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return { error: "Page must be positive and limit must be between 1 and 100." };
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";

  if (search.length > 100) {
    return { error: "Search text must be 100 characters or fewer." };
  }

  return { data: { page, limit, search } };
}
