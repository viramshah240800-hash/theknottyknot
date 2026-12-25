import mongoose from "mongoose";

const styleSnapshotSchema = new mongoose.Schema(
  {
    id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BraceletStyle",
      required: true,
    },
    name: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    basePrice: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const charmSnapshotSchema = new mongoose.Schema(
  {
    id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Charm",
      required: true,
    },
    name: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    position: { type: Number, required: true, min: 0 },
    x: { type: Number, min: 0, max: 100, default: 50 },
    y: { type: Number, min: 0, max: 100, default: 50 },
  },
  { _id: false },
);

const braceletNotificationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["submitted", "pending", "approved", "rejected", "reply"],
      required: true,
    },
    eventId: { type: String, trim: true, maxlength: 64 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      required: true,
    },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, trim: true, maxlength: 100 },
    phone: { type: String, trim: true, maxlength: 20 },
    street: { type: String, trim: true, maxlength: 200 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    postalCode: { type: String, trim: true, maxlength: 20 },
    country: { type: String, trim: true, maxlength: 100 },
  },
  { _id: false },
);

const braceletOrderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    braceletStyle: {
      type: styleSnapshotSchema,
      required: true,
    },
    charms: {
      type: [charmSnapshotSchema],
      validate: {
        validator: (charms) => charms.length > 0 && charms.length <= 8,
        message: "A bracelet must have between 1 and 8 charms.",
      },
    },
    wristSize: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    shippingAddress: {
      type: shippingAddressSchema,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    adminResponse: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    notifications: {
      type: [braceletNotificationSchema],
      default: [],
    },
  },
  { timestamps: true },
);

export default mongoose.models.BraceletOrder ||
  mongoose.model("BraceletOrder", braceletOrderSchema);
