import express from "express";
import rateLimit from "express-rate-limit";

import {
  getCustomerMedicines,
  getCustomerProductById
} from "../controllers/customerController.js";
import {
  confirmStripeCheckout,
  confirmRazorpayCheckout,
  createCashOnDeliveryOrder,
  createRazorpayOrder,
  createStripePaymentIntent,
  getCheckoutQuote,
  getCustomerOrder,
  getCustomerOrders,
  requestCustomerOrderCancellation,
  requestCustomerOrderReturn
} from "../controllers/checkoutController.js";
import {
  addCustomerCartItem,
  addCustomerWishlistItem,
  getCustomerCart,
  getCustomerWishlist,
  removeCustomerCartItem,
  removeCustomerWishlistItem,
  updateCustomerCartItem
} from "../controllers/customerCommerceController.js";
import { authorize, protect } from "../middleware/auth.js";

const router = express.Router();
const checkoutRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many checkout attempts. Please wait and try again."
  }
});
const orderRequestRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many order requests. Please wait and try again."
  }
});

router.get("/medicines", protect, authorize("customer"), getCustomerMedicines);
router.get("/products/:id", protect, authorize("customer"), getCustomerProductById);
router.get("/cart", protect, authorize("customer"), getCustomerCart);
router.post("/cart/items", protect, authorize("customer"), addCustomerCartItem);
router.patch("/cart/items/:medicineId", protect, authorize("customer"), updateCustomerCartItem);
router.delete("/cart/items/:medicineId", protect, authorize("customer"), removeCustomerCartItem);
router.get("/wishlist", protect, authorize("customer"), getCustomerWishlist);
router.post("/wishlist/:medicineId", protect, authorize("customer"), addCustomerWishlistItem);
router.delete("/wishlist/:medicineId", protect, authorize("customer"), removeCustomerWishlistItem);
router.post("/checkout/quote", protect, authorize("customer"), checkoutRateLimit, getCheckoutQuote);
router.post("/checkout/stripe/payment-intent", protect, authorize("customer"), checkoutRateLimit, createStripePaymentIntent);
router.post("/checkout/stripe/confirm", protect, authorize("customer"), checkoutRateLimit, confirmStripeCheckout);
router.post("/checkout/razorpay/order", protect, authorize("customer"), checkoutRateLimit, createRazorpayOrder);
router.post("/checkout/razorpay/confirm", protect, authorize("customer"), checkoutRateLimit, confirmRazorpayCheckout);
router.post("/checkout/cod", protect, authorize("customer"), checkoutRateLimit, createCashOnDeliveryOrder);
router.post("/orders/:orderId/cancellation-request", protect, authorize("customer"), orderRequestRateLimit, requestCustomerOrderCancellation);
router.post("/orders/:orderId/return-request", protect, authorize("customer"), orderRequestRateLimit, requestCustomerOrderReturn);
router.get("/orders", protect, authorize("customer"), getCustomerOrders);
router.get("/orders/:orderId", protect, authorize("customer"), getCustomerOrder);

export default router;
