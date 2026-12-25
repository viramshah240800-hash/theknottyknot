import { Router } from "express";
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  getAdminReport,
  getAdminCategories,
  getAdminProducts,
  getDashboard,
  updateCategory,
  updateProduct,
  uploadProductImages,
} from "../controllers/adminController.js";
import {
  deleteAdminCharm,
  getAdminBraceletOrders,
  getAdminCharms,
  saveAdminCharm,
  updateAdminBraceletOrder,
} from "../controllers/braceletController.js";
import { uploadAdminBraceletImage } from "../controllers/braceletImageController.js";
import {
  addAdminCarouselImage,
  deleteAdminCarouselImage,
  updateAdminCarousel,
  updateAdminCarouselImage,
  updateAdminLogo,
} from "../controllers/brandingController.js";
import {
  getAdminOrders,
  updateAdminOrderStatus,
} from "../controllers/adminOrderController.js";
import authenticate from "../middleware/authMiddleware.js";
import requireAdmin from "../middleware/adminMiddleware.js";
import uploadImages from "../middleware/imageUploadMiddleware.js";

const router = Router();

router.use(authenticate, requireAdmin);

router.get("/dashboard", getDashboard);
router.get("/reports/orders", getAdminReport);
router.get("/orders", getAdminOrders);
router.put("/orders/:id/status", updateAdminOrderStatus);
router.get("/products", getAdminProducts);
router.post("/products", createProduct);
router.put("/products/:id", updateProduct);
router.delete("/products/:id", deleteProduct);
router.get("/categories", getAdminCategories);
router.post("/categories", createCategory);
router.put("/categories/:id", updateCategory);
router.delete("/categories/:id", deleteCategory);
router.post("/uploads/images", uploadImages.array("images", 8), uploadProductImages);
router.post("/branding/logo", uploadImages.single("image"), updateAdminLogo);
router.post(
  "/branding/carousel",
  uploadImages.array("images"),
  updateAdminCarousel,
);
router.post(
  "/branding/carousel/image",
  uploadImages.single("image"),
  addAdminCarouselImage,
);
router.put(
  "/branding/carousel/:index",
  uploadImages.single("image"),
  updateAdminCarouselImage,
);
router.delete(
  "/branding/carousel/:index",
  deleteAdminCarouselImage,
);
router.get("/bracelet-builder/charms", getAdminCharms);
router.post("/bracelet-builder/charms", saveAdminCharm);
router.put("/bracelet-builder/charms/:id", saveAdminCharm);
router.delete("/bracelet-builder/charms/:id", deleteAdminCharm);
router.post(
  "/bracelet-builder/images",
  uploadImages.single("image"),
  uploadAdminBraceletImage,
);
router.get("/bracelet-builder/orders", getAdminBraceletOrders);
router.put("/bracelet-builder/orders/:id", updateAdminBraceletOrder);

export default router;
