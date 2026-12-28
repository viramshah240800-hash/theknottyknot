import Product from "../models/Product.js";

function createInventoryError(message, code = "INVENTORY_UNAVAILABLE") {
  return Object.assign(new Error(message), {
    statusCode: 409,
    code,
    expose: true,
  });
}

function getProductGroups(items) {
  const groups = new Map();

  for (const item of items) {
    if (!item.product) {
      continue;
    }
    const productId = item.product.toString();
    const group = groups.get(productId) || {
      productId,
      name: item.name,
      quantity: 0,
      items: [],
    };
    group.quantity += item.quantity;
    group.items.push(item);
    groups.set(productId, group);
  }

  return [...groups.values()];
}

export async function reserveOrderInventory(order, session) {
  if (order.inventoryReserved) {
    return;
  }

  for (const item of getProductGroups(order.items)) {
    const product = await Product.findById(item.productId).session(session);
    if (!product) {
      throw createInventoryError(
        `A product in this order is no longer available.`,
      );
    }

    const inventoryManaged = product.availability !== "made_to_order";
    for (const orderItem of item.items) {
      orderItem.inventoryManaged = inventoryManaged;
    }
    if (!inventoryManaged) {
      continue;
    }

    const result = await Product.updateOne(
      {
        _id: item.productId,
        availability: "available",
        stock: { $gte: item.quantity },
      },
      { $inc: { stock: -item.quantity } },
      { session },
    );
    if (result.modifiedCount !== 1) {
      throw createInventoryError(
        `There is no longer enough stock for ${item.name}.`,
      );
    }
  }

  order.inventoryReserved = true;
}

export async function restoreOrderInventory(order, session) {
  if (!order.inventoryReserved) {
    return;
  }

  for (const item of getProductGroups(order.items)) {
    const inventoryManaged = item.items[0].inventoryManaged;
    if (inventoryManaged === false) {
      continue;
    }

    const product = await Product.findById(item.productId).session(session);
    if (!product) {
      throw createInventoryError(
        `Stock for ${item.name} cannot be restored because the product no longer exists.`,
        "INVENTORY_RESTORE_FAILED",
      );
    }

    if (inventoryManaged === undefined && product.availability === "made_to_order") {
      continue;
    }

    const result = await Product.updateOne(
      { _id: item.productId },
      { $inc: { stock: item.quantity } },
      { session },
    );
    if (result.modifiedCount !== 1) {
      throw createInventoryError(
        `Stock for ${item.name} could not be restored.`,
        "INVENTORY_RESTORE_FAILED",
      );
    }
  }

  order.inventoryReserved = false;
}
