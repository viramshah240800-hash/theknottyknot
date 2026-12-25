import { Router } from "express";

const router = Router();

router.get("/", (request, response) => {
  response.json({ status: "ok", message: "Backend is connected." });
});

export default router;
