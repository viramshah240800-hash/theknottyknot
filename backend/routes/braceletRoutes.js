import { Router } from "express";
import {
  createBraceletOrder,
  getBraceletOptions,
  getMyBraceletOrders,
} from "../controllers/braceletController.js";
import {
  getBraceletBaseImage,
  getBraceletImage,
} from "../controllers/braceletImageController.js";
import authenticate from "../middleware/authMiddleware.js";

const router = Router();

router.get("/images/assets/:filename", getBraceletBaseImage);
router.get("/images/:id", getBraceletImage);
router.get("/", getBraceletOptions);
router.get("/orders/mine", authenticate, getMyBraceletOrders);
router.post("/orders", authenticate, createBraceletOrder);

export default router;
