import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import brandingRoutes from "./routes/brandingRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import braceletRoutes from "./routes/braceletRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import productRoutes from "./routes/productRoutes.js";

const app = express();
const uploadsDirectory = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "uploads",
);

const allowedOrigins = (
  process.env.FRONTEND_URL || "http://localhost:5173,http://localhost:5174"
)
  .split(",")
  .map((origin) => origin.trim());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("This website origin is not allowed."));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());
app.use("/uploads", express.static(uploadsDirectory));
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/branding", brandingRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/bracelets", braceletRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
