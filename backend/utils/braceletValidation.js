import mongoose from "mongoose";
import braceletPricing from "./braceletPricing.js";
import { isValidBraceletGridFsImageUrl } from "./imageUrl.js";

const orderStatuses = new Set(["pending", "approved", "rejected"]);
const objectIdPattern = /^[a-f\d]{24}$/i;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validText(value, maximumLength, required = false) {
  if (typeof value !== "string") {
    return !required && value === undefined;
  }

  const text = value.trim();
  return (
    (!required || text.length > 0) &&
    text.length <= maximumLength &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)
  );
}

function validateCatalogItem(input, itemLabel) {
  if (!isRecord(input)) {
    return { error: `Provide ${itemLabel} details.` };
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  const image = typeof input.image === "string" ? input.image.trim() : "";
  if (!validText(name, 100, true)) {
    return {
      error: `${itemLabel} name is required and must be 100 characters or fewer.`,
    };
  }

  if (!validText(description, 500)) {
    return { error: `${itemLabel} description must be 500 characters or fewer.` };
  }

  if (!isValidBraceletGridFsImageUrl(image)) {
    return {
      error: `${itemLabel} images must be uploaded to bracelet image storage.`,
    };
  }

  if (input.isActive !== undefined && typeof input.isActive !== "boolean") {
    return { error: `${itemLabel} active status must be true or false.` };
  }

  return {
    data: {
      name,
      description,
      image,
      isActive: input.isActive ?? true,
    },
  };
}

export function validateCharmInput(input) {
  return validateCatalogItem(input, "Charm");
}

export function validateBraceletOrderInput(input) {
  if (!isRecord(input)) {
    return { error: "Provide your bracelet design." };
  }

  if (!objectIdPattern.test(input.styleId || "")) {
    return { error: "Choose a valid bracelet style." };
  }

  if (
    !Array.isArray(input.charmIds) ||
    input.charmIds.length < 1 ||
    input.charmIds.length > braceletPricing.maxCharms ||
    input.charmIds.some(
      (id) => typeof id !== "string" || !objectIdPattern.test(id),
    )
  ) {
    return {
      error: `Choose between 1 and ${braceletPricing.maxCharms} valid charms.`,
    };
  }

  if (
    input.charmPositions !== undefined &&
    (!Array.isArray(input.charmPositions) ||
      input.charmPositions.length !== input.charmIds.length ||
      input.charmPositions.some(
        (position) =>
          !isRecord(position) ||
          typeof position.x !== "number" ||
          !Number.isFinite(position.x) ||
          position.x < 0 ||
          position.x > 100 ||
          typeof position.y !== "number" ||
          !Number.isFinite(position.y) ||
          position.y < 0 ||
          position.y > 100,
      ))
  ) {
    return { error: "Bracelet charm positions must be valid percentages." };
  }

  const wristSize = input.wristSize ?? "";
  const notes = input.notes ?? "";
  const shippingAddress = input.shippingAddress;

  if (!validText(wristSize, 100)) {
    return { error: "Wrist size must be 100 characters or fewer." };
  }

  if (!validText(notes, 500)) {
    return { error: "Notes must be 500 characters or fewer." };
  }

  if (!isRecord(shippingAddress)) {
    return { error: "Provide a shipping address for your bracelet request." };
  }

  const addressLimits = {
    fullName: 100,
    phone: 20,
    street: 200,
    city: 100,
    state: 100,
    postalCode: 20,
    country: 100,
  };
  for (const [field, maximumLength] of Object.entries(addressLimits)) {
    if (!validText(shippingAddress[field], maximumLength, true)) {
      return {
        error: `Shipping ${field} is required and must be ${maximumLength} characters or fewer.`,
      };
    }
  }

  return {
    data: {
      styleId: input.styleId.toLowerCase(),
      charmIds: input.charmIds.map((id) => id.toLowerCase()),
      charmPositions: input.charmPositions?.map(({ x, y }) => ({ x, y })) || [],
      wristSize: wristSize.trim(),
      notes: notes.trim(),
      shippingAddress: Object.fromEntries(
        Object.keys(addressLimits).map((field) => [
          field,
          shippingAddress[field].trim(),
        ]),
      ),
    },
  };
}

export function validateBraceletOrderStatusInput(input) {
  if (!isRecord(input) || !orderStatuses.has(input.status)) {
    return { error: "Choose a valid bracelet order status." };
  }

  const adminResponse = input.adminResponse ?? "";
  if (!validText(adminResponse, 1000)) {
    return { error: "Admin response must be 1,000 characters or fewer." };
  }

  return {
    data: {
      status: input.status,
      adminResponse: adminResponse.trim(),
    },
  };
}

export function isValidBraceletId(value) {
  return typeof value === "string" && mongoose.isValidObjectId(value);
}
