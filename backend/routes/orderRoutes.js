import { Router } from "express";
import {
  createRazorpayOrder,
  createManualPaidProductOrder,
  getMyOrder,
  getMyOrders,
  verifyRazorpayPayment,
} from "../controllers/orderController.js";
import authenticate from "../middleware/authMiddleware.js";

const router = Router();

router.use(authenticate);
router.get("/mine", getMyOrders);
router.get("/:id", getMyOrder);
router.post("/razorpay", createRazorpayOrder);
router.post("/manual-payment", createManualPaidProductOrder);
router.post("/razorpay/verify", verifyRazorpayPayment);

export default router;
