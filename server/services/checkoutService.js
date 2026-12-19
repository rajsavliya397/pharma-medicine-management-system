import mongoose from "mongoose";

import Cart from "../models/Cart.js";
import Coupon from "../models/Coupon.js";
import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import {
  buildProductPipeline,
  getAvailableBatchMatch,
  getProductIdentityMatch,
  toPublicProduct
} from "./customerCatalog.js";

export const checkoutError = (statusCode, message, code) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  return error;
};

const money = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;
const addressRequiredFields = [
  "fullName",
  "phone",
  "addressLine1",
  "city",
  "state",
  "postalCode"
];

const resolveShippingAddress = (user, body) => {
  if (body.addressId !== undefined) {
    if (!mongoose.isValidObjectId(body.addressId)) {
      throw checkoutError(400, "Select a valid saved address");
    }
    const savedAddress = user.addresses.id(body.addressId);
    if (!savedAddress) {
      throw checkoutError(400, "The selected saved address was not found");
    }
    return {
      fullName: savedAddress.fullName,
      phone: savedAddress.phone,
      addressLine1: savedAddress.addressLine1,
      addressLine2: savedAddress.addressLine2 || "",
      city: savedAddress.city,
      state: savedAddress.state,
      postalCode: savedAddress.postalCode,
      country: savedAddress.country || "India"
    };
  }

  const input = body.shippingAddress;
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw checkoutError(400, "Choose a saved address or enter a delivery address");
  }

  const address = {};
  for (const field of addressRequiredFields) {
    const value = input[field];
    if (typeof value !== "string" || !value.trim()) {
      throw checkoutError(400, `${field} is required`);
    }
    address[field] = value.trim();
  }
  address.addressLine2 =
    typeof input.addressLine2 === "string" ? input.addressLine2.trim() : "";
  address.country =
    typeof input.country === "string" && input.country.trim()
      ? input.country.trim()
      : "India";

  const fieldLimits = {
    fullName: 100,
    phone: 30,
    addressLine1: 200,
    addressLine2: 200,
    city: 100,
    state: 100,
    postalCode: 20,
    country: 100
  };
  for (const [field, maxLength] of Object.entries(fieldLimits)) {
    if (address[field].length > maxLength) {
      throw checkoutError(400, `${field} must be ${maxLength} characters or fewer`);
    }
  }
  return address;
};

const shippingAmount = (shippingMethod) => {
  const defaults = { standard: 50, express: 100, pickup: 0 };
  const configured = process.env[`SHIPPING_${shippingMethod.toUpperCase()}_AMOUNT`];
  const amount = configured === undefined ? defaults[shippingMethod] : Number(configured);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`SHIPPING_${shippingMethod.toUpperCase()}_AMOUNT must be non-negative`);
  }
  return money(amount);
};

const getCouponDiscount = async ({ code, userId, subtotal, lines }) => {
  if (!code) {
    return { coupon: null, couponCode: "", discountAmount: 0 };
  }
  if (typeof code !== "string" || code.trim().length > 40) {
    throw checkoutError(400, "Enter a valid coupon code");
  }

  const couponCode = code.trim().toUpperCase();
  const now = new Date();
  const coupon = await Coupon.findOne({
    code: couponCode,
    isActive: true,
    startsAt: { $lte: now },
    $or: [{ endsAt: null }, { endsAt: { $gt: now } }]
  });
  if (!coupon) {
    throw checkoutError(400, "This coupon is invalid, inactive, or expired");
  }
  if (
    coupon.maxRedemptions !== null &&
    coupon.redemptionCount >= coupon.maxRedemptions
  ) {
    throw checkoutError(400, "This coupon has reached its redemption limit");
  }

  const usedByCustomer = await Order.countDocuments({
    user: userId,
    coupon: coupon._id,
    status: {
      $in: ["confirmed", "processing", "shipped", "delivered", "return_requested", "returned"]
    }
  });
  if (usedByCustomer >= coupon.maxRedemptionsPerUser) {
    throw checkoutError(400, "You have already used this coupon the maximum number of times");
  }
  if (subtotal < coupon.minimumOrderAmount) {
    throw checkoutError(
      400,
      `This coupon requires a minimum order of ₹${coupon.minimumOrderAmount.toFixed(2)}`
    );
  }

  const categoryIds = new Set(
    coupon.applicableCategories.map((categoryId) => categoryId.toString())
  );
  const medicineIds = new Set(
    coupon.applicableMedicines.map((medicineId) => medicineId.toString())
  );
  const hasScope = categoryIds.size > 0 || medicineIds.size > 0;
  const eligibleSubtotal = lines.reduce((total, line) => {
    const matchesCategory =
      line.product.categoryRef &&
      categoryIds.has(line.product.categoryRef.toString());
    const matchesMedicine = line.product.batchIds.some((id) =>
      medicineIds.has(id.toString())
    );
    return !hasScope || matchesCategory || matchesMedicine
      ? total + line.lineTotal
      : total;
  }, 0);
  if (eligibleSubtotal <= 0) {
    throw checkoutError(400, "This coupon does not apply to the products in your cart");
  }

  let discountAmount =
    coupon.discountType === "percentage"
      ? (eligibleSubtotal * coupon.discountValue) / 100
      : Math.min(eligibleSubtotal, coupon.discountValue);
  if (coupon.maximumDiscountAmount !== null) {
    discountAmount = Math.min(discountAmount, coupon.maximumDiscountAmount);
  }

  return {
    coupon,
    couponCode,
    discountAmount: money(discountAmount)
  };
};

const findAvailableProduct = async (medicineId) => {
  const medicine = await Medicine.findById(medicineId).lean();
  if (!medicine) {
    throw checkoutError(409, "A cart product is no longer available", "PRODUCT_UNAVAILABLE");
  }
  const [product] = await Medicine.aggregate([
    ...buildProductPipeline({
      ...getAvailableBatchMatch(),
      ...getProductIdentityMatch(medicine)
    }),
    { $limit: 1 }
  ]);
  if (!product) {
    throw checkoutError(409, `${medicine.name} is no longer available`, "PRODUCT_UNAVAILABLE");
  }
  return product;
};

export const createCheckoutQuote = async ({ user, input }) => {
  if (!["standard", "express", "pickup"].includes(input.shippingMethod)) {
    throw checkoutError(400, "Choose a valid shipping method");
  }

  const shippingAddress = resolveShippingAddress(user, input);
  const cart = await Cart.findOne({ user: user._id });
  if (!cart || cart.items.length === 0) {
    throw checkoutError(400, "Your cart is empty");
  }

  const lines = [];
  for (const cartItem of cart.items) {
    const product = await findAvailableProduct(cartItem.medicine);
    if (cartItem.quantity > product.availableQuantity) {
      throw checkoutError(
        409,
        `Only ${product.availableQuantity} item(s) of ${product.name} are available`,
        "INSUFFICIENT_STOCK"
      );
    }
    lines.push({
      product,
      quantity: cartItem.quantity,
      unitPrice: money(product.sellingPrice),
      lineTotal: money(product.sellingPrice * cartItem.quantity)
    });
  }

  const subtotal = money(lines.reduce((total, line) => total + line.lineTotal, 0));
  const { coupon, couponCode, discountAmount } = await getCouponDiscount({
    code: input.couponCode,
    userId: user._id,
    subtotal,
    lines
  });
  const shippingAmountValue = shippingAmount(input.shippingMethod);
  const taxRate = process.env.CHECKOUT_TAX_RATE === undefined
    ? 0
    : Number(process.env.CHECKOUT_TAX_RATE);
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    throw new Error("CHECKOUT_TAX_RATE must be between 0 and 100");
  }
  const taxAmount = money(((subtotal - discountAmount) * taxRate) / 100);
  const totalAmount = money(
    subtotal - discountAmount + shippingAmountValue + taxAmount
  );
  if (totalAmount <= 0) {
    throw checkoutError(400, "The order total must be greater than zero");
  }

  return {
    user,
    cart,
    lines,
    shippingAddress,
    shippingMethod: input.shippingMethod,
    coupon,
    couponCode,
    subtotal,
    discountAmount,
    shippingAmount: shippingAmountValue,
    taxAmount,
    totalAmount,
    currency: "INR",
    publicQuote: {
      items: lines.map((line) => ({
        medicine: toPublicProduct(line.product),
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal
      })),
      subtotal,
      couponCode,
      discountAmount,
      shippingMethod: input.shippingMethod,
      shippingAmount: shippingAmountValue,
      taxAmount,
      totalAmount,
      currency: "INR"
    }
  };
};
