import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    sourceKey: {
      type: String,
      required: true,
      unique: true,
      maxlength: 120,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    braceletOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BraceletOrder",
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      index: true,
    },
    type: {
      type: String,
      enum: [
        "submitted",
        "pending",
        "approved",
        "rejected",
        "reply",
        "order_status",
      ],
      required: true,
    },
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
        "approved",
        "rejected",
      ],
      required: true,
    },
    message: { type: String, trim: true, maxlength: 1000, default: "" },
    charmNames: { type: String, trim: true, maxlength: 800, default: "" },
    createdAt: { type: Date, default: Date.now },
    clearedAt: { type: Date, default: null },
  },
  { timestamps: false },
);

notificationSchema.index({ user: 1, clearedAt: 1, createdAt: -1 });

export default mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
