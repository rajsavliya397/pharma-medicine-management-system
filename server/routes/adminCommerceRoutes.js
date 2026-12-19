import express from "express";

import {
  createAdminReview,
  createCategory,
  createCoupon,
  deactivateCategory,
  deactivateCoupon,
  getAdminOrders,
  listCategories,
  listCoupons,
  listReviews,
  moderateReview,
  resolveAdminOrderRequest,
  updateAdminOrder,
  updateCategory,
  updateCoupon
} from "../controllers/adminCommerceController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = express.Router();

router.use(protect);

router.get("/orders", authorize("admin", "pharmacist", "staff"), getAdminOrders);
router.patch("/orders/:orderId", authorize("admin", "pharmacist"), updateAdminOrder);
router.patch("/orders/:orderId/requests/:requestType", authorize("admin", "pharmacist"), resolveAdminOrderRequest);
router.get("/categories", authorize("admin", "pharmacist", "staff"), listCategories);

router.use(authorize("admin"));
router.post("/categories", createCategory);
router.patch("/categories/:categoryId", updateCategory);
router.delete("/categories/:categoryId", deactivateCategory);
router.get("/coupons", listCoupons);
router.post("/coupons", createCoupon);
router.patch("/coupons/:couponId", updateCoupon);
router.delete("/coupons/:couponId", deactivateCoupon);
router.get("/reviews", listReviews);
router.post("/reviews", createAdminReview);
router.patch("/reviews/:reviewId", moderateReview);

export default router;
