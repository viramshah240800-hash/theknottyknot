import mongoose from "mongoose";

const siteSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      enum: ["brand"],
      required: true,
      unique: true,
    },
    logoUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    carouselImages: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true },
);

export default mongoose.models.SiteSetting ||
  mongoose.model("SiteSetting", siteSettingSchema);
