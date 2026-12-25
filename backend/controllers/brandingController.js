import SiteSetting from "../models/SiteSetting.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  isSupportedImage,
  storeProductImage,
} from "../utils/imageStorage.js";

const defaultLogoUrl = "/assets/the-knotty-knot-logo.jpg";
const defaultCarouselImages = [
  "/uploads/products/0a93a4fb-effb-4dfd-a91f-3c31daf6a1a4.jpg",
  "/uploads/products/crochet-blanket.jpg",
  "/uploads/products/crochet-bird-plushie.png",
];

export const getBranding = asyncHandler(async (_request, response) => {
  const setting = await SiteSetting.findOne({ key: "brand" }).lean();
  response.json({
    logoUrl: setting?.logoUrl || defaultLogoUrl,
    carouselImages:
      setting?.carouselImages?.length > 0
        ? setting.carouselImages
        : defaultCarouselImages,
  });
});

export const updateAdminLogo = asyncHandler(async (request, response) => {
  if (!request.file) {
    return response.status(400).json({ message: "Choose a logo image." });
  }

  if (!isSupportedImage(request.file)) {
    return response.status(400).json({
      message: "The logo must be a valid JPEG, PNG, or WebP image.",
    });
  }

  const logoUrl = await storeProductImage(request.file);
  const setting = await SiteSetting.findOneAndUpdate(
    { key: "brand" },
    { $set: { logoUrl } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  response.json({ logoUrl: setting.logoUrl });
});

export const updateAdminCarousel = asyncHandler(async (request, response) => {
  if (!request.files?.length) {
    return response.status(400).json({
      message: "Choose one or more carousel images.",
    });
  }

  if (request.files.some((file) => !isSupportedImage(file))) {
    return response.status(400).json({
      message: "Every carousel image must be a valid JPEG, PNG, or WebP image.",
    });
  }

  const carouselImages = await Promise.all(
    request.files.map((file) => storeProductImage(file)),
  );
  const setting = await SiteSetting.findOneAndUpdate(
    { key: "brand" },
    {
      $set: { carouselImages },
      $setOnInsert: { logoUrl: defaultLogoUrl },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  response.json({ carouselImages: setting.carouselImages });
});

export const updateAdminCarouselImage = asyncHandler(
  async (request, response) => {
    const index = Number(request.params.index);

    if (!Number.isInteger(index) || index < 0) {
      return response.status(400).json({
        message: "Choose a valid carousel image position.",
      });
    }

    if (!request.file) {
      return response.status(400).json({
        message: "Choose a replacement carousel image.",
      });
    }

    if (!isSupportedImage(request.file)) {
      return response.status(400).json({
        message: "The replacement must be a valid JPEG, PNG, or WebP image.",
      });
    }

    const existingSetting = await SiteSetting.findOne({ key: "brand" }).lean();
    const carouselImages =
      existingSetting?.carouselImages?.length > 0
        ? [...existingSetting.carouselImages]
        : [...defaultCarouselImages];

    if (index >= carouselImages.length) {
      return response.status(400).json({
        message: "That carousel image position does not exist.",
      });
    }

    carouselImages[index] = await storeProductImage(request.file);
    const setting = await SiteSetting.findOneAndUpdate(
      { key: "brand" },
      {
        $set: { carouselImages },
        $setOnInsert: { logoUrl: defaultLogoUrl },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );

    response.json({ carouselImages: setting.carouselImages });
  },
);

export const addAdminCarouselImage = asyncHandler(async (request, response) => {
  if (!request.file) {
    return response.status(400).json({
      message: "Choose a carousel image to add.",
    });
  }

  if (!isSupportedImage(request.file)) {
    return response.status(400).json({
      message: "The carousel image must be a valid JPEG, PNG, or WebP image.",
    });
  }

  const existingSetting = await SiteSetting.findOne({ key: "brand" }).lean();
  const carouselImages =
    existingSetting?.carouselImages?.length > 0
      ? [...existingSetting.carouselImages]
      : [...defaultCarouselImages];
  carouselImages.push(await storeProductImage(request.file));

  const setting = await SiteSetting.findOneAndUpdate(
    { key: "brand" },
    {
      $set: { carouselImages },
      $setOnInsert: { logoUrl: defaultLogoUrl },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  response.json({ carouselImages: setting.carouselImages });
});

export const deleteAdminCarouselImage = asyncHandler(
  async (request, response) => {
    const index = Number(request.params.index);

    if (!Number.isInteger(index) || index < 0) {
      return response.status(400).json({
        message: "Choose a valid carousel image position.",
      });
    }

    const existingSetting = await SiteSetting.findOne({ key: "brand" }).lean();
    const carouselImages =
      existingSetting?.carouselImages?.length > 0
        ? [...existingSetting.carouselImages]
        : [...defaultCarouselImages];

    if (index >= carouselImages.length) {
      return response.status(400).json({
        message: "That carousel image position does not exist.",
      });
    }

    carouselImages.splice(index, 1);
    const setting = await SiteSetting.findOneAndUpdate(
      { key: "brand" },
      {
        $set: { carouselImages },
        $setOnInsert: { logoUrl: defaultLogoUrl },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );

    response.json({ carouselImages: setting.carouselImages });
  },
);
