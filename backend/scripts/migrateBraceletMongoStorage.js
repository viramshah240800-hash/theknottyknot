import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import BraceletOrder from "../models/BraceletOrder.js";
import BraceletStyle from "../models/BraceletStyle.js";
import Charm from "../models/Charm.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { getBraceletNotificationHistory } from "../utils/braceletNotifications.js";
import { storeBraceletImage } from "../utils/braceletImageStorage.js";

const publicDirectory = path.resolve(
  fileURLToPath(new URL("../../frontend/public/", import.meta.url)),
);
const uploadDirectory = path.resolve(
  fileURLToPath(new URL("../uploads/products/", import.meta.url)),
);
const migratedImages = new Map();
const imageIdPattern = /^\/api\/bracelets\/images\/[a-f\d]{24}$/i;

function sourceFile(sourceUrl) {
  if (/^\/assets\/[a-z\d/-]+\.svg$/i.test(sourceUrl)) {
    const relativePath = sourceUrl.slice(1);
    const filePath = path.resolve(publicDirectory, relativePath);
    if (!filePath.startsWith(`${publicDirectory}${path.sep}`)) {
      throw new Error(`Unsupported bracelet image path: ${sourceUrl}`);
    }

    return {
      filePath,
      contentType: "image/svg+xml",
      filename: path.basename(filePath),
    };
  }

  const uploadMatch = sourceUrl.match(
    /^\/uploads\/products\/([a-f\d-]+)\.(jpg|jpeg|png|webp)$/i,
  );
  if (uploadMatch) {
    const filePath = path.resolve(
      uploadDirectory,
      uploadMatch[1] + path.extname(sourceUrl),
    );
    if (!filePath.startsWith(`${uploadDirectory}${path.sep}`)) {
      throw new Error(`Unsupported bracelet image path: ${sourceUrl}`);
    }
    const extension = path.extname(sourceUrl).toLowerCase();
    const contentType =
      extension === ".png"
        ? "image/png"
        : extension === ".webp"
          ? "image/webp"
          : "image/jpeg";
    return { filePath, contentType, filename: path.basename(filePath) };
  }

  throw new Error(`Cannot migrate unsupported bracelet image URL: ${sourceUrl}`);
}

async function migrateImage(sourceUrl) {
  if (!sourceUrl || imageIdPattern.test(sourceUrl)) {
    return sourceUrl;
  }

  if (migratedImages.has(sourceUrl)) {
    return migratedImages.get(sourceUrl);
  }

  const { filePath, contentType, filename } = sourceFile(sourceUrl);
  const image = await storeBraceletImage({
    buffer: await readFile(filePath),
    contentType,
    filename,
    sourceUrl,
  });
  migratedImages.set(sourceUrl, image);
  return image;
}

async function migrateCatalogImages() {
  let stylesUpdated = 0;
  let charmsUpdated = 0;
  let ordersUpdated = 0;

  const styles = await BraceletStyle.find();
  for (const style of styles) {
    const image = await migrateImage(style.image);
    if (image !== style.image) {
      style.image = image;
      await style.save();
      stylesUpdated += 1;
    }
  }

  const charms = await Charm.find();
  for (const charm of charms) {
    const image = await migrateImage(charm.image);
    if (image !== charm.image) {
      charm.image = image;
      await charm.save();
      charmsUpdated += 1;
    }
  }

  const orders = await BraceletOrder.find();
  for (const order of orders) {
    let changed = false;
    const styleImage = await migrateImage(order.braceletStyle.image);
    if (styleImage !== order.braceletStyle.image) {
      order.braceletStyle.image = styleImage;
      changed = true;
    }

    for (const charm of order.charms) {
      const image = await migrateImage(charm.image);
      if (image !== charm.image) {
        charm.image = image;
        changed = true;
      }
    }

    if (changed) {
      await order.save();
      ordersUpdated += 1;
    }
  }

  const baseImage = await migrateImage("/assets/reguler-bracelet-base.svg");
  return { stylesUpdated, charmsUpdated, ordersUpdated, baseImage };
}

async function migrateNotifications() {
  const userClearDates = await User.collection
    .find(
      { braceletNotificationsClearedAt: { $type: "date" } },
      { projection: { _id: 1, braceletNotificationsClearedAt: 1 } },
    )
    .toArray();
  const clearedAtByUser = new Map(
    userClearDates.map((user) => [
      user._id.toString(),
      user.braceletNotificationsClearedAt,
    ]),
  );
  const orders = await BraceletOrder.find().lean();
  const validSourceKeys = new Set();
  const knownOrderIds = new Set(orders.map((order) => order._id.toString()));
  let notificationCount = 0;

  for (const order of orders) {
    const charmNames = (order.charms || [])
      .map((charm) => charm.name)
      .join(" · ");

    for (const [index, event] of getBraceletNotificationHistory(order).entries()) {
      const orderId = order._id.toString();
      const sourceKey = event.eventId
        ? `${orderId}:${event.eventId}`
        : `legacy:${orderId}:${index}`;
      validSourceKeys.add(sourceKey);
      const createdAt = new Date(event.createdAt || order.createdAt || Date.now());
      const userClearDate = clearedAtByUser.get(order.user.toString());
      const clearedAt =
        userClearDate && createdAt.getTime() <= userClearDate.getTime()
          ? userClearDate
          : null;

      await Notification.updateOne(
        { sourceKey },
        {
          $setOnInsert: {
            sourceKey,
            user: order.user,
            braceletOrder: order._id,
            type: event.type,
            status: event.status,
            message: event.message || "",
            charmNames,
            createdAt,
            clearedAt,
          },
        },
        { upsert: true },
      );
      notificationCount += 1;
    }
  }

  const existingNotificationKeys = await Notification.find()
    .select("sourceKey")
    .lean();
  const orphanedSourceKeys = existingNotificationKeys
    .map(({ sourceKey }) => sourceKey)
    .filter((sourceKey) => {
      const [orderId, eventId] = sourceKey.split(":");
      return (
        knownOrderIds.has(orderId) &&
        /^[a-f\d]{24}$/i.test(eventId || "") &&
        !validSourceKeys.has(sourceKey)
      );
    });
  if (orphanedSourceKeys.length > 0) {
    await Notification.deleteMany({
      sourceKey: { $in: orphanedSourceKeys },
    });
  }

  await User.collection.updateMany(
    { braceletNotificationsClearedAt: { $exists: true } },
    { $unset: { braceletNotificationsClearedAt: "" } },
  );

  return {
    ordersRead: orders.length,
    notificationEvents: notificationCount,
    orphanedNotificationsRemoved: orphanedSourceKeys.length,
  };
}

async function migrateBraceletMongoStorage() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing. Add it to backend/.env.");
  }

  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  try {
    const images = await migrateCatalogImages();
    const notifications = await migrateNotifications();
    const [gridFsImages, storedNotifications] = await Promise.all([
      mongoose.connection.db.collection("braceletImages.files").countDocuments(),
      Notification.countDocuments(),
    ]);

    console.log(
      JSON.stringify(
        {
          images,
          notifications,
          gridFsImages,
          storedNotifications,
          baseImage: images.baseImage,
        },
        null,
        2,
      ),
    );
  } finally {
    await mongoose.disconnect();
  }
}

migrateBraceletMongoStorage().catch((error) => {
  console.error(`Could not migrate bracelet MongoDB storage: ${error.message}`);
  process.exitCode = 1;
});
