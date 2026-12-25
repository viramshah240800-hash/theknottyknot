import { Router } from "express";
import {
  clearMyCart,
  getMyCart,
  updateMyCart,
} from "../controllers/cartController.js";
import authenticate from "../middleware/authMiddleware.js";

const router = Router();

router.use(authenticate);
router.get("/", getMyCart);
router.put("/", updateMyCart);
router.delete("/", clearMyCart);

export default router;
