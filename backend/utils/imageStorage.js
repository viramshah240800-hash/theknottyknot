import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const imageSignatures = {
  "image/jpeg": (buffer) =>
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff,
  "image/png": (buffer) =>
    buffer.length >= 8 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/webp": (buffer) =>
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP",
};

const extensionsByMimeType = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const productImageDirectory = fileURLToPath(
  new URL("../uploads/products/", import.meta.url),
);

export function isSupportedImage(file) {
  return imageSignatures[file.mimetype]?.(file.buffer) === true;
}

export async function storeProductImage(file) {
  const extension = extensionsByMimeType[file.mimetype];

  if (!extension || !isSupportedImage(file)) {
    const error = new Error(
      "One or more files are not valid JPEG, PNG, or WebP images.",
    );
    error.statusCode = 400;
    throw error;
  }

  await mkdir(productImageDirectory, { recursive: true });

  const filename = `${randomUUID()}.${extension}`;
  await writeFile(path.join(productImageDirectory, filename), file.buffer, {
    flag: "wx",
  });

  return `/uploads/products/${filename}`;
}
