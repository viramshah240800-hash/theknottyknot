import "dotenv/config";
import mongoose from "mongoose";
import Category from "../models/Category.js";
import Product from "../models/Product.js";

const categories = [
  {
    name: "Crochet Home",
    slug: "crochet-home",
    description: "Handmade crochet pieces for cosy home spaces.",
  },
  {
    name: "Crochet Toys",
    slug: "crochet-toys",
    description: "Soft handmade crochet toys and keepsakes.",
  },
  {
    name: "Crochet Wearables",
    slug: "crochet-wearables",
    description: "Handmade crochet wearables and soft wardrobe details.",
  },
  {
    name: "Crochet Accessories",
    slug: "crochet-accessories",
    description: "Small handmade crochet accessories for bags and keys.",
  },
  {
    name: "Crochet Tools",
    slug: "crochet-tools",
    description: "Colourful crochet tools for makers and hobbyists.",
  },
  {
    name: "Crochet Keepsakes",
    slug: "crochet-keepsakes",
    description: "Thoughtful crochet keepsakes made to be treasured.",
  },
];

const products = [
  {
    name: "Handmade Crochet Blanket",
    description:
      "A colourful handmade crochet blanket with warm, cosy texture for a relaxed home.",
    images: ["/uploads/products/crochet-blanket.jpg"],
    price: 1299,
    categorySlug: "crochet-home",
    availableColors: ["Brown", "Pink", "Purple"],
    stock: 5,
    availability: "available",
  },
  {
    name: "Crochet Doll Cardigan",
    description:
      "A soft handmade crochet cardigan designed as a charming wearable piece for a doll.",
    images: ["/uploads/products/crochet-cardigan.jpg"],
    price: 499,
    categorySlug: "crochet-wearables",
    availableColors: ["Pink", "Cream"],
    stock: 8,
    availability: "available",
  },
  {
    name: "Crochet Bird Plushie",
    description:
      "A playful handmade crochet bird plushie with a soft, expressive finish.",
    images: ["/uploads/products/crochet-bird-plushie.png"],
    price: 699,
    categorySlug: "crochet-toys",
    availableColors: ["Cream", "Blue"],
    stock: 6,
    availability: "available",
  },
  {
    name: "Micro-Crochet Mouse Keychains",
    description:
      "Tiny handmade crochet mouse keychains that add a playful personal touch to bags and keys.",
    images: ["/uploads/products/crochet-mouse-keychains.png"],
    price: 449,
    categorySlug: "crochet-accessories",
    availableColors: ["Grey", "Cream"],
    stock: 14,
    availability: "available",
  },
  {
    name: "Colourful Crochet Hook Set",
    description:
      "A colourful crochet hook set for makers who love creating handmade pieces.",
    images: ["/uploads/products/crochet-hooks.jpg"],
    price: 599,
    categorySlug: "crochet-tools",
    availableColors: ["Mixed colours"],
    stock: 18,
    availability: "available",
  },
  {
    name: "Crochet Tree Keepsake",
    description:
      "A small handmade crochet tree keepsake, created as a thoughtful decorative gift.",
    images: ["/uploads/products/crochet-tree.jpg"],
    price: 549,
    categorySlug: "crochet-keepsakes",
    availableColors: ["Green", "Cream"],
    stock: 9,
    availability: "available",
  },
];

async function seedCatalog() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing. Add it to backend/.env.");
  }

  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  try {
    const categoryMap = new Map();
    for (const category of categories) {
      const saved = await Category.findOneAndUpdate(
        { slug: category.slug },
        { $set: { ...category, isActive: true } },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );
      categoryMap.set(category.slug, saved._id);
    }

    const results = [];
    for (const product of products) {
      const { categorySlug, ...details } = product;
      const saved = await Product.findOneAndUpdate(
        { name: product.name },
        {
          $set: {
            ...details,
            category: categoryMap.get(categorySlug),
            orderMode: "payment",
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );
      results.push(saved.name);
    }

    console.log(
      JSON.stringify(
        {
          categories: categories.map((category) => category.name),
          products: results,
        },
        null,
        2,
      ),
    );
  } finally {
    await mongoose.disconnect();
  }
}

seedCatalog().catch((error) => {
  console.error(`Could not seed the crochet catalog: ${error.message}`);
  process.exitCode = 1;
});
