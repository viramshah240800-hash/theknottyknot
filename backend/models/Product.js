import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    images: {
      type: [{ type: String, trim: true }],
      validate: {
        validator: (images) => images.length > 0,
        message: "Add at least one product image.",
      },
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    discountPrice: {
      type: Number,
      default: null,
      min: 0,
      validate: {
        validator(value) {
          return value == null || value < this.price;
        },
        message: "Discount price must be lower than the regular price.",
      },
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    availableColors: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    size: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    availability: {
      type: String,
      enum: ["available", "out_of_stock", "made_to_order"],
      default: "available",
    },
    orderMode: {
      type: String,
      enum: ["payment", "request"],
      default: "payment",
      required: true,
    },
    averageRating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    ratingCount: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { timestamps: true },
);

export default mongoose.models.Product ||
  mongoose.model("Product", productSchema);
