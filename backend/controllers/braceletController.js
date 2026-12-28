import BraceletStyle from "../models/BraceletStyle.js";
import Charm from "../models/Charm.js";
import asyncHandler from "../utils/asyncHandler.js";
import { builtInBraceletStyle } from "../utils/braceletBase.js";
import braceletPricing from "../utils/braceletPricing.js";
import {
  isValidBraceletId,
  validateCharmInput,
} from "../utils/braceletValidation.js";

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
