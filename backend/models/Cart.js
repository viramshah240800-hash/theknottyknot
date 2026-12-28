import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ["product", "bracelet"],
      default: "product",
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required() {
        return this.kind !== "bracelet";
      },
    },
    bracelet: {
      style: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "BraceletStyle",
      },
      charms: [{
        charm: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Charm",
          required: true,
        },
        x: { type: Number, min: 0, max: 100 },
        y: { type: Number, min: 0, max: 100 },
      }],
      wristSize: { type: String, trim: true, maxlength: 100, default: "" },
      notes: { type: String, trim: true, maxlength: 500, default: "" },
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    selectedColor: { type: String, trim: true },
    selectedSize: { type: String, trim: true },
  },
  { _id: false },
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
    couponCode: { type: String, trim: true, uppercase: true },
  },
  { timestamps: true },
);

export default mongoose.models.Cart || mongoose.model("Cart", cartSchema);
