import { Router } from "express";
import {
  clearMyNotifications,
  getMyNotifications,
} from "../controllers/notificationController.js";
import authenticate from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", authenticate, getMyNotifications);
router.delete("/", authenticate, clearMyNotifications);

export default router;
