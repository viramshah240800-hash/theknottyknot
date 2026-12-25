import { randomUUID } from "node:crypto";
import BraceletOrder from "../models/BraceletOrder.js";
import BraceletStyle from "../models/BraceletStyle.js";
import Charm from "../models/Charm.js";
import asyncHandler from "../utils/asyncHandler.js";
import { builtInBraceletStyle } from "../utils/braceletBase.js";
import braceletPricing from "../utils/braceletPricing.js";
import {
  isValidBraceletId,
  validateBraceletOrderInput,
  validateBraceletOrderStatusInput,
  validateCharmInput,
} from "../utils/braceletValidation.js";
import { createBraceletOrderSnapshot } from "../utils/braceletOrderSnapshot.js";
import {
  braceletSubmittedMessage,
  getBraceletNotificationHistory,
  recordBraceletOrderUpdate,
} from "../utils/braceletNotifications.js";
import { syncBraceletOrderNotifications } from "../utils/braceletNotificationSync.js";

function parseId(id, label, response) {
  if (!isValidBraceletId(id)) {
    response.status(400).json({ message: `Invalid ${label} ID.` });
    return false;
  }

  return true;
}

function validationError(validation, response) {
  if (validation.error) {
    response.status(400).json({ message: validation.error });
    return true;
  }

  return false;
}

export const getBraceletOptions = asyncHandler(async (_request, response) => {
  const [style, charms] = await Promise.all([
    BraceletStyle.findOne({
      isActive: true,
      name: /^reguler$/i,
    }).lean(),
    Charm.find({ isActive: true })
      .select("name description image isActive")
      .sort({ name: 1 })
      .lean(),
  ]);

  response.json({
    styles: [style || builtInBraceletStyle],
    charms,
    maxCharms: braceletPricing.maxCharms,
    pricing: braceletPricing,
  });
});

export const createBraceletOrder = asyncHandler(async (request, response) => {
  const validation = validateBraceletOrderInput(request.body);

  if (validationError(validation, response)) {
    return;
  }

  const {
    styleId,
    charmIds,
    charmPositions,
    wristSize,
    notes,
    shippingAddress,
  } = validation.data;
  const style =
    styleId === builtInBraceletStyle._id
      ? builtInBraceletStyle
      : await BraceletStyle.findOne({
          _id: styleId,
          isActive: true,
          name: /^reguler$/i,
        }).lean();

  if (!style) {
    return response.status(400).json({
      message: "The selected bracelet base is unavailable.",
    });
  }

  const uniqueCharmIds = [...new Set(charmIds)];
  const availableCharms = await Charm.find({
    _id: { $in: uniqueCharmIds },
    isActive: true,
  })
    .select("name image")
    .lean();
  const charmById = new Map(
    availableCharms.map((charm) => [charm._id.toString(), charm]),
  );

  if (charmById.size !== uniqueCharmIds.length) {
    return response.status(400).json({
      message: "One or more selected charms are no longer available.",
    });
  }

  const orderSnapshot = createBraceletOrderSnapshot(
    style,
    availableCharms,
    charmIds,
    charmPositions,
  );

  const braceletOrder = await BraceletOrder.create({
    user: request.user._id,
    braceletStyle: orderSnapshot.braceletStyle,
    charms: orderSnapshot.charms,
    wristSize,
    notes,
    shippingAddress,
    totalPrice: orderSnapshot.totalPrice,
    notifications: [
      {
        type: "submitted",
        eventId: randomUUID(),
        status: "pending",
        message: braceletSubmittedMessage,
      },
    ],
  });
  await syncBraceletOrderNotifications(braceletOrder);

  response.status(201).json({
    order: {
      _id: braceletOrder._id,
      status: braceletOrder.status,
      totalPrice: braceletOrder.totalPrice,
    },
  });
});

export const getMyBraceletOrders = asyncHandler(async (request, response) => {
  const orders = await BraceletOrder.find({ user: request.user._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  response.json({
    orders: orders.map((order) => ({
      ...order,
      notifications: getBraceletNotificationHistory(order).map(
        (notification) =>
          notification.type === "submitted"
            ? { ...notification, message: braceletSubmittedMessage }
            : notification,
      ),
    })),
  });
});

export const getAdminCharms = asyncHandler(async (_request, response) => {
  const charms = await Charm.find()
    .select("name description image isActive")
    .sort({ name: 1 })
    .lean();
  response.json({ charms });
});

export const saveAdminCharm = asyncHandler(async (request, response) => {
  const validation = validateCharmInput(request.body);
  if (validationError(validation, response)) {
    return;
  }

  if (request.params.id) {
    if (!parseId(request.params.id, "charm", response)) {
      return;
    }

    const charm = await Charm.findById(request.params.id);
    if (!charm) {
      return response.status(404).json({ message: "Charm not found." });
    }

    charm.set(validation.data);
    await charm.save();
    return response.json({ charm });
  }

  const charm = await Charm.create(validation.data);
  response.status(201).json({ charm });
});

export const deleteAdminCharm = asyncHandler(async (request, response) => {
  if (!parseId(request.params.id, "charm", response)) {
    return;
  }

  const charm = await Charm.findByIdAndDelete(request.params.id);
  if (!charm) {
    return response.status(404).json({ message: "Charm not found." });
  }

  response.json({ message: "Charm deleted." });
});

export const getAdminBraceletOrders = asyncHandler(
  async (_request, response) => {
    const orders = await BraceletOrder.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    response.json({ orders });
  },
);

export const updateAdminBraceletOrder = asyncHandler(
  async (request, response) => {
    if (!parseId(request.params.id, "bracelet order", response)) {
      return;
    }

    const validation = validateBraceletOrderStatusInput(request.body);
    if (validationError(validation, response)) {
      return;
    }

    const order = await BraceletOrder.findById(request.params.id);
    if (!order) {
      return response.status(404).json({ message: "Bracelet order not found." });
    }

    recordBraceletOrderUpdate(order, validation.data);
    await order.save();
    await syncBraceletOrderNotifications(order);
    await order.populate("user", "name email");
    response.json({ order });
  },
);
