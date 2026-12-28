import { Router } from "express";
import { getBraceletOptions } from "../controllers/braceletController.js";
import {
  getBraceletBaseImage,
  getBraceletImage,
} from "../controllers/braceletImageController.js";

const router = Router();

router.get("/images/assets/:filename", getBraceletBaseImage);
router.get("/images/:id", getBraceletImage);
router.get("/", getBraceletOptions);

export default router;
