import express from "express";

import {
  getMedicines,
  getMedicineById,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  getLowStockMedicines,
  getExpiringMedicines,
  getExpiredMedicines
} from "../controllers/medicineController.js";

import {
  protect,
  authorize
} from "../middleware/auth.js";

const router = express.Router();

router.use(protect, authorize("admin", "pharmacist", "staff"));

// Alerts
router.get("/low-stock", getLowStockMedicines);
router.get("/expiring", getExpiringMedicines);
router.get("/expired", getExpiredMedicines);

// CRUD
router.get("/", getMedicines);
router.get("/:id", getMedicineById);

router.post(
  "/",
  authorize("admin", "pharmacist"),
  createMedicine
);

router.put(
  "/:id",
  authorize("admin", "pharmacist"),
  updateMedicine
);

router.delete(
  "/:id",
  authorize("admin"),
  deleteMedicine
);

export default router;