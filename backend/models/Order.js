import mongoose from "mongoose";

const braceletStyleSnapshotSchema = new mongoose.Schema(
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

const braceletCharmSnapshotSchema = new mongoose.Schema(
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

const orderBraceletSchema = new mongoose.Schema(
  {
    braceletStyle: {
      type: braceletStyleSnapshotSchema,
      required: true,
    },
    charms: {
      type: [braceletCharmSnapshotSchema],
      validate: {
        validator: (charms) => charms.length > 0 && charms.length <= 8,
        message: "A bracelet must have between 1 and 8 charms.",
      },
    },
    wristSize: { type: String, trim: true, maxlength: 100, default: "" },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { _id: false },
);

const orderItemSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ["product", "bracelet"],
      default: "product",
      required: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
    },
    bracelet: { type: orderBraceletSchema },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    selectedColor: {
      type: String,
      trim: true,
    },
    selectedSize: {
      type: String,
      trim: true,
    },
    inventoryManaged: {
      type: Boolean,
    },
  },
  { _id: false },
);

const orderAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => items.length > 0,
        message: "An order must contain at least one item.",
      },
    },
    shippingAddress: {
      type: orderAddressSchema,
      required: true,
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingCost: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ["INR"], default: "INR", required: true },
    couponCode: { type: String, trim: true, uppercase: true },
    status: {
      type: String,
      enum: [
        "pending",
        "successful",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "completed",
        "cancelled",
      ],
      default: "pending",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded", "not_required"],
      default: "pending",
    },
    orderType: {
      type: String,
      enum: ["payment", "request", "demo"],
      default: "payment",
      required: true,
    },
    paymentProvider: {
      type: String,
      enum: ["razorpay", "manual"],
      default: "razorpay",
    },
    razorpayOrderId: { type: String, trim: true },
    razorpayPaymentId: { type: String, trim: true },
    paymentReceivedAt: { type: Date },
    paymentCapturedAt: { type: Date },
    paymentRefundedAt: { type: Date },
    razorpayRefundId: { type: String, trim: true },
    razorpayRefundStatus: {
      type: String,
      enum: ["pending", "processed"],
    },
    inventoryReserved: { type: Boolean, default: false },
    cancellationRequestedAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: true },
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index(
  { razorpayOrderId: 1 },
  { unique: true, sparse: true },
);
orderSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, sparse: true },
);

export default mongoose.models.Order || mongoose.model("Order", orderSchema);
