import express from "express";

import {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier
} from "../controllers/supplierController.js";

import {
  protect,
  authorize
} from "../middleware/auth.js";

const router = express.Router();

router.use(protect, authorize("admin", "pharmacist", "staff"));

router.get("/", getSuppliers);
router.get("/:id", getSupplierById);

router.post(
  "/",
  authorize("admin", "pharmacist"),
  createSupplier
);

router.put(
  "/:id",
  authorize("admin", "pharmacist"),
  updateSupplier
);

router.delete(
  "/:id",
  authorize("admin"),
  deleteSupplier
);

export default router;