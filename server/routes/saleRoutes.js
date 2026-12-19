import express from "express";

import {
  getSales,
  getSaleById,
  createSale
} from "../controllers/saleController.js";

import {
  protect,
  authorize
} from "../middleware/auth.js";

const router = express.Router();

router.use(protect, authorize("admin", "pharmacist", "staff"));

router.get("/", getSales);
router.get("/:id", getSaleById);

router.post(
  "/",
  authorize("admin", "pharmacist", "staff"),
  createSale
);

export default router;