import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import Charm from "../models/Charm.js";
import { storeBraceletImage } from "../utils/braceletImageStorage.js";

const publicDirectory = path.resolve(
  fileURLToPath(new URL("../../frontend/public/", import.meta.url)),
);

const starterCharms = [
  {
    name: "Panda",
    description: "A playful enamel-style panda charm.",
    image: "/assets/charms/panda.svg",
  },
  {
    name: "Heart",
    description: "A soft pink heart with a warm gold finish.",
    image: "/assets/charms/heart.svg",
  },
  {
    name: "Daisy",
    description: "A cheerful white daisy with a sunny centre.",
    image: "/assets/charms/daisy.svg",
  },
  {
    name: "Star",
    description: "A little sea-glass blue star charm.",
    image: "/assets/charms/star.svg",
  },
  {
    name: "Butterfly",
    description: "A colourful butterfly with delicate enamel wings.",
    image: "/assets/charms/butterfly.svg",
  },
  {
    name: "Moon & Star",
    description: "A golden crescent moon with a tiny companion star.",
    image: "/assets/charms/moon-star.svg",
  },
];

async function seedBraceletCharms() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing. Add it to backend/.env.");
  }

  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  const added = [];
  const updated = [];
  const unchanged = [];

  try {
    for (const charm of starterCharms) {
      const image = await storeBraceletImage({
        buffer: await readFile(
          path.resolve(publicDirectory, charm.image.slice(1)),
        ),
        contentType: "image/svg+xml",
        filename: path.basename(charm.image),
        sourceUrl: charm.image,
      });
      const existing = await Charm.findOne({ name: charm.name })
        .select("_id image")
        .lean();

      if (!existing) {
        await Charm.create({ ...charm, image, isActive: true });
        added.push(charm.name);
      } else if (
        existing.image === charm.image ||
        (charm.name === "Panda" && existing.image !== image)
      ) {
        await Charm.updateOne(
          { _id: existing._id },
          { $set: { image, description: charm.description } },
        );
        updated.push(charm.name);
      } else {
        unchanged.push(charm.name);
      }
    }

    console.log(
      JSON.stringify({ added, updated, unchanged }, null, 2),
    );
  } finally {
    await mongoose.disconnect();
  }
}

seedBraceletCharms().catch((error) => {
  console.error(`Could not seed bracelet charms: ${error.message}`);
  process.exitCode = 1;
});
