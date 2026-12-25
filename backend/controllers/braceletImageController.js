import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import {
  findBraceletImageById,
  findBraceletImageBySource,
  getBraceletImageBucket,
  storeBraceletImage,
} from "../utils/braceletImageStorage.js";
import { isSupportedImage } from "../utils/imageStorage.js";

function streamBraceletImage(file, response, next, cacheControl) {
  response.set({
    "Cache-Control": cacheControl,
    "Content-Type":
      file.contentType ||
      file.metadata?.contentType ||
      "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });
  const stream = getBraceletImageBucket().openDownloadStream(file._id);
  stream.once("error", (error) => {
    if (response.headersSent) {
      response.destroy(error);
      return;
    }
    next(error);
  });
  stream.pipe(response);
}

export const getBraceletImage = asyncHandler(async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) {
    return response.status(400).json({ message: "Invalid bracelet image ID." });
  }

  const file = await findBraceletImageById(request.params.id);
  if (!file) {
    return response.status(404).json({ message: "Bracelet image not found." });
  }

  streamBraceletImage(
    file,
    response,
    next,
    "public, max-age=31536000, immutable",
  );
});

export const getBraceletBaseImage = asyncHandler(
  async (request, response, next) => {
    const filename = request.params.filename;
    if (filename !== "reguler-bracelet-base.svg") {
      return response.status(404).json({ message: "Bracelet image not found." });
    }

    const file = await findBraceletImageBySource(`/assets/${filename}`);
    if (!file) {
      return response.status(404).json({
        message: "The bracelet base image has not been migrated to MongoDB.",
      });
    }

    streamBraceletImage(file, response, next, "public, max-age=3600");
  },
);

export const uploadAdminBraceletImage = asyncHandler(
  async (request, response) => {
    if (!request.file) {
      return response.status(400).json({ message: "Choose an image to upload." });
    }

    if (!isSupportedImage(request.file)) {
      return response.status(400).json({
        message: "The image must be a valid JPEG, PNG, or WebP file.",
      });
    }

    const extensions = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    const image = await storeBraceletImage({
      buffer: request.file.buffer,
      contentType: request.file.mimetype,
      filename: `bracelet-${new mongoose.Types.ObjectId().toString()}.${extensions[request.file.mimetype]}`,
    });

    response.status(201).json({ image });
  },
);
