import { Router } from "express";
import { getBranding } from "../controllers/brandingController.js";

const router = Router();

router.get("/", getBranding);

export default router;
