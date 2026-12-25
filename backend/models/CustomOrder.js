import mongoose from "mongoose";

const customOrderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
    },
    selectedColors: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    requestedSize: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    requirements: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    personalMessage: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    referenceImages: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    quotedPrice: {
      type: Number,
      min: 0,
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    adminResponse: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true },
);

export default mongoose.models.CustomOrder ||
  mongoose.model("CustomOrder", customOrderSchema);
