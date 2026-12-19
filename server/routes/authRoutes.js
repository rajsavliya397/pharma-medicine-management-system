import express from "express";
import rateLimit from "express-rate-limit";

import {
  addAddress,
  createUser,
  deleteAddress,
  getAdminUsers,
  getMe,
  login,
  register,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  updateAddress,
  updateAdminUser,
  updateMe,
  verifyEmail
} from "../controllers/authController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = express.Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attempts. Please wait and try again."
  }
});

router.post("/login", authRateLimit, login);
router.post("/register", authRateLimit, register);
router.post("/verify-email", authRateLimit, verifyEmail);
router.post("/resend-verification", authRateLimit, resendVerification);
router.post("/forgot-password", authRateLimit, requestPasswordReset);
router.post("/reset-password", authRateLimit, resetPassword);

router.get("/me", protect, getMe);
router.patch("/me", protect, updateMe);
router.post("/addresses", protect, addAddress);
router.patch("/addresses/:addressId", protect, updateAddress);
router.delete("/addresses/:addressId", protect, deleteAddress);

router.post("/users", protect, authorize("admin"), createUser);
router.get("/users", protect, authorize("admin"), getAdminUsers);
router.patch("/users/:userId", protect, authorize("admin"), updateAdminUser);

export default router;
