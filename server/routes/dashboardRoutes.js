import express from "express";

import { getDashboard } from "../controllers/dashboardController.js";

import { protect, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, authorize("admin", "pharmacist", "staff"), getDashboard);

export default router;