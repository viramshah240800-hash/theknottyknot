import { validateBraceletDesignInput } from "./braceletValidation.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const controlCharacters = /[\u0000-\u001f]/;

function cleanText(value, maximumLength) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maximumLength &&
    !controlCharacters.test(value)
  );
}

export function validateCheckoutInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Provide checkout details." };
  }

  if (
    !Array.isArray(input.items) ||
    input.items.length === 0 ||
    input.items.length > 30
  ) {
    return { error: "Your bag must contain between 1 and 30 items." };
  }

  const items = [];
  for (const item of input.items) {
    if (item?.kind === "bracelet") {
      if (
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 20
      ) {
        return { error: "A bracelet quantity in your bag is invalid." };
      }

      const design = validateBraceletDesignInput(item.bracelet);
      if (design.error) {
        return design;
      }
      items.push({
        kind: "bracelet",
        quantity: item.quantity,
        bracelet: design.data,
      });
      continue;
    }

    if (
      !item ||
      typeof item !== "object" ||
      (item.kind !== undefined && item.kind !== "product") ||
      !objectIdPattern.test(item.productId || "") ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 20
    ) {
      return { error: "Your bag contains an invalid product or quantity." };
    }

    if (
      (item.selectedColor !== undefined &&
        (typeof item.selectedColor !== "string" ||
          item.selectedColor.trim().length > 40 ||
          controlCharacters.test(item.selectedColor))) ||
      (item.selectedSize !== undefined &&
        (typeof item.selectedSize !== "string" ||
          item.selectedSize.trim().length > 80 ||
          controlCharacters.test(item.selectedSize)))
    ) {
      return { error: "A product option is invalid." };
    }

    items.push({
      kind: "product",
      productId: item.productId.toLowerCase(),
      quantity: item.quantity,
      selectedColor: item.selectedColor?.trim() || "",
      selectedSize: item.selectedSize?.trim() || "",
    });
  }

  const address = input.shippingAddress;
  if (!address || typeof address !== "object" || Array.isArray(address)) {
    return { error: "Provide a delivery address." };
  }

  const requiredAddressFields = [
    ["fullName", 100, "recipient name"],
    ["phone", 20, "phone number"],
    ["street", 250, "street address"],
    ["city", 100, "city"],
    ["state", 100, "state or province"],
    ["postalCode", 20, "postal code"],
    ["country", 100, "country"],
  ];

  for (const [field, maximumLength, label] of requiredAddressFields) {
    if (!cleanText(address[field], maximumLength)) {
      return { error: `Enter a valid ${label}.` };
    }
  }

  return {
    data: {
      items,
      shippingAddress: {
        fullName: address.fullName.trim(),
        phone: address.phone.trim(),
        street: address.street.trim(),
        city: address.city.trim(),
        state: address.state.trim(),
        postalCode: address.postalCode.trim(),
        country: address.country.trim(),
      },
    },
  };
}
