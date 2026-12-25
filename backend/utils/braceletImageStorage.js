import mongoose from "mongoose";

const bucketName = "braceletImages";

export function getBraceletImageBucket() {
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error("MongoDB must be connected before accessing bracelet images.");
  }

  return new mongoose.mongo.GridFSBucket(database, { bucketName });
}

export function braceletImageUrl(fileId) {
  return `/api/bracelets/images/${fileId.toString()}`;
}

export async function findBraceletImageById(fileId) {
  return getBraceletImageBucket()
    .find({ _id: new mongoose.Types.ObjectId(fileId) })
    .next();
}

export async function findBraceletImageBySource(sourceUrl) {
  return getBraceletImageBucket()
    .find({ "metadata.sourceUrl": sourceUrl })
    .sort({ uploadDate: -1 })
    .next();
}

export async function storeBraceletImage({
  buffer,
  contentType,
  filename,
  sourceUrl = null,
}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Bracelet image data must be a non-empty buffer.");
  }

  if (sourceUrl) {
    const existing = await findBraceletImageBySource(sourceUrl);
    if (existing) {
      return braceletImageUrl(existing._id);
    }
  }

  const uploadStream = getBraceletImageBucket().openUploadStream(filename, {
    contentType,
    metadata: { contentType, sourceUrl },
  });

  return new Promise((resolve, reject) => {
    uploadStream.once("error", reject);
    uploadStream.once("finish", () =>
      resolve(braceletImageUrl(uploadStream.id)),
    );
    uploadStream.end(buffer);
  });
}
