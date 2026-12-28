import { validateBraceletDesignInput } from "./braceletValidation.js";

const objectIdPattern = /^[a-f\d]{24}$/i;

export function validateCartInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Provide shopping-bag items." };
  }

  if (
    !Array.isArray(input.items) ||
    input.items.length > 30
  ) {
    return { error: "A shopping bag can contain up to 30 product options." };
  }

  const items = [];
  const uniqueOptions = new Set();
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

      const bracelet = design.data;
      const key = JSON.stringify(bracelet);
      if (uniqueOptions.has(key)) {
        return { error: "Combine matching bracelets into one quantity." };
      }
      uniqueOptions.add(key);
      items.push({
        kind: "bracelet",
        quantity: item.quantity,
        bracelet: {
          style: bracelet.styleId,
          charms: bracelet.charmIds.map((charmId, index) => ({
            charm: charmId,
            x: bracelet.charmPositions[index]?.x,
            y: bracelet.charmPositions[index]?.y,
          })),
          wristSize: bracelet.wristSize,
          notes: bracelet.notes,
        },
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
      return { error: "A product or quantity in your bag is invalid." };
    }

    const selectedColor =
      typeof item.selectedColor === "string" ? item.selectedColor.trim() : "";
    const selectedSize =
      typeof item.selectedSize === "string" ? item.selectedSize.trim() : "";
    if (
      selectedColor.length > 40 ||
      selectedSize.length > 80 ||
      /[\u0000-\u001f]/.test(selectedColor + selectedSize)
    ) {
      return { error: "A selected product option is invalid." };
    }

    const productId = item.productId.toLowerCase();
    const key = `product:${productId}:${selectedColor.toLowerCase()}:${selectedSize.toLowerCase()}`;
    if (uniqueOptions.has(key)) {
      return { error: "Combine matching products into one quantity." };
    }
    uniqueOptions.add(key);
    items.push({
      product: productId,
      quantity: item.quantity,
      selectedColor,
      selectedSize,
    });
  }

  return { data: { items } };
}
