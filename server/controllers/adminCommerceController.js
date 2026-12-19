import mongoose from "mongoose";

import Category from "../models/Category.js";
import Coupon from "../models/Coupon.js";
import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import Payment from "../models/Payment.js";
import Review from "../models/Review.js";
import User from "../models/User.js";
import { getStripeClient } from "../services/stripeClient.js";
import {
  createRazorpayRefund,
  fetchRazorpayRefunds
} from "../services/razorpayService.js";

const orderStatuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "return_requested", "returned"];
const reviewStatuses = ["pending", "approved", "rejected"];
const orderTransitions = {
  confirmed: ["processing"],
  processing: ["shipped"],
  shipped: ["delivered"]
};

const pageOptions = (query) => {
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(query.limit) || 20)));
  return { page, limit, skip: (page - 1) * limit };
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const slugify = (value) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const invalidInput = (res, message) =>
  res.status(400).json({ success: false, message });
const inputError = (message) => Object.assign(new Error(message), { statusCode: 400 });

const listCategories = async (req, res, next) => {
  try {
    const categories = await Category.find(req.user.role === "admin" ? {} : { isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    return res.json({ success: true, categories });
  } catch (error) {
    return next(error);
  }
};

const getCategoryPayload = (body, existing) => {
  const name = body.name === undefined ? existing?.name : body.name;
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
    throw inputError("Category name must be between 2 and 80 characters");
  }
  const description = body.description === undefined ? existing?.description || "" : body.description;
  const imageUrl = body.imageUrl === undefined ? existing?.imageUrl || "" : body.imageUrl;
  const sortOrder = body.sortOrder === undefined ? existing?.sortOrder || 0 : Number(body.sortOrder);
  const isActive = body.isActive === undefined ? existing?.isActive ?? true : body.isActive;
  if (body.slug !== undefined && typeof body.slug !== "string") {
    throw inputError("Enter a valid category slug");
  }
  const slug = body.slug === undefined
    ? (name === existing?.name ? existing?.slug : slugify(name))
    : slugify(body.slug);

  if (!slug || slug.length > 100) throw inputError("Enter a valid category name or slug");
  if (typeof description !== "string" || description.length > 1000) {
    throw inputError("Category description must be 1000 characters or fewer");
  }
  if (typeof imageUrl !== "string" || imageUrl.length > 2048) {
    throw inputError("Category image URL must be 2048 characters or fewer");
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    throw inputError("Category sort order must be a non-negative whole number");
  }
  if (typeof isActive !== "boolean") throw inputError("Category active status must be true or false");

  return {
    name: name.trim(),
    slug,
    description: description.trim(),
    imageUrl: imageUrl.trim(),
    sortOrder,
    isActive
  };
};

const createCategory = async (req, res, next) => {
  try {
    const category = await Category.create(getCategoryPayload(req.body || {}));
    return res.status(201).json({ success: true, category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "That category slug already exists" });
    if (error.statusCode === 400) return invalidInput(res, error.message);
    return next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.categoryId)) {
      return res.status(404).json({ success: false, message: "Category not found" });
    }
    const category = await Category.findById(req.params.categoryId);
    if (!category) return res.status(404).json({ success: false, message: "Category not found" });
    const previousName = category.name;
    Object.assign(category, getCategoryPayload(req.body || {}, category));
    await category.save();
    if (previousName !== category.name) {
      await Medicine.updateMany(
        { categoryRef: category._id },
        { $set: { category: category.name } }
      );
    }
    return res.json({ success: true, category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "That category slug already exists" });
    if (error.statusCode === 400) return invalidInput(res, error.message);
    return next(error);
  }
};

const deactivateCategory = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.categoryId)) {
      return res.status(404).json({ success: false, message: "Category not found" });
    }
    const category = await Category.findByIdAndUpdate(
      req.params.categoryId,
      { $set: { isActive: false } },
      { new: true, runValidators: true }
    );
    if (!category) return res.status(404).json({ success: false, message: "Category not found" });
    return res.json({ success: true, category });
  } catch (error) {
    return next(error);
  }
};

const getAdminOrders = async (req, res, next) => {
  try {
    const { page, limit, skip } = pageOptions(req.query);
    const filter = {};
    if (req.query.status) {
      if (!orderStatuses.includes(req.query.status)) return invalidInput(res, "Choose a valid order status");
      filter.status = req.query.status;
    }
    if (req.query.search) {
      const search = String(req.query.search).trim().slice(0, 100);
      if (search) {
        const regex = new RegExp(escapeRegex(search), "i");
        const matchingUsers = await User.find({
          $or: [{ name: regex }, { email: regex }]
        }).select("_id").limit(500).lean();
        filter.$or = [
          { orderNumber: regex },
          { user: { $in: matchingUsers.map((user) => user._id) } }
        ];
      }
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate("user", "name email phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter)
    ]);
    const payments = orders.length
      ? await Payment.find({ order: { $in: orders.map((order) => order._id) } })
        .select("order provider status amount currency")
        .sort({ createdAt: -1 })
        .lean()
      : [];
    const paymentByOrder = new Map();
    for (const payment of payments) {
      if (!paymentByOrder.has(payment.order.toString())) {
        paymentByOrder.set(payment.order.toString(), payment);
      }
    }

    return res.json({
      success: true,
      orders: orders.map((order) => ({
        ...order,
        payment: paymentByOrder.get(order._id.toString()) || null
      })),
      total,
      page,
      pages: Math.ceil(total / limit)
    });
  } catch (error) {
    return next(error);
  }
};

const updateAdminOrder = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    const { status, trackingNumber, note } = req.body || {};
    let trackingNumberChanged = false;
    if (trackingNumber !== undefined) {
      if (typeof trackingNumber !== "string" || trackingNumber.trim().length > 100) {
        return invalidInput(res, "Tracking number must be 100 characters or fewer");
      }
      const normalizedTrackingNumber = trackingNumber.trim();
      trackingNumberChanged = normalizedTrackingNumber !== order.trackingNumber;
      order.trackingNumber = normalizedTrackingNumber;
    }
    if (note !== undefined && (typeof note !== "string" || note.length > 500)) {
      return invalidInput(res, "Order note must be 500 characters or fewer");
    }
    if (status !== undefined) {
      if (
        ["pending", "processing"].includes(order.cancellationRequest?.status) ||
        ["pending", "processing"].includes(order.returnRequest?.status)
      ) {
        return res.status(409).json({
          success: false,
          message: "Resolve the customer's open order request before changing fulfillment status"
        });
      }
      if (!orderTransitions[order.status]?.includes(status)) {
        return res.status(409).json({
          success: false,
          message: `Order status cannot move from ${order.status} to ${status}`
        });
      }
      order.status = status;
      order.statusHistory.push({
        status,
        note: typeof note === "string" ? note.trim().slice(0, 500) : "",
        changedBy: req.user.id
      });

      if (status === "delivered") {
        order.deliveredAt = new Date();
        const codPayment = await Payment.findOne({
          order: order._id,
          provider: "cod",
          status: { $in: ["pending", "paid"] }
        });
        if (codPayment) {
          if (codPayment.status === "pending") {
            codPayment.status = "paid";
            codPayment.paidAt = new Date();
            await codPayment.save();
          }
          order.paymentStatus = codPayment.status;
        }
      }
    }
    if (trackingNumberChanged) {
      order.statusHistory.push({
        status: order.status,
        note: "Tracking number updated",
        changedBy: req.user.id
      });
    }
    if (status === undefined && !trackingNumberChanged) {
      return invalidInput(res, "Provide a valid status or tracking number");
    }
    await order.save();
    return res.json({ success: true, order });
  } catch (error) {
    return next(error);
  }
};

const requestFieldForType = (type) => {
  if (type === "cancellation") return "cancellationRequest";
  if (type === "return") return "returnRequest";
  return null;
};

const requestConflict = (message) =>
  Object.assign(new Error(message), { statusCode: 409 });

const refundStripePayment = async (order, payment, request) => {
  if (!payment.providerPaymentId) {
    throw requestConflict("The Stripe payment is missing its payment reference");
  }
  const stripe = getStripeClient();
  const targetAmount = Math.round(payment.amount * 100);
  const existing = await stripe.refunds.list({
    payment_intent: payment.providerPaymentId,
    limit: 100
  });
  if (existing.has_more) {
    throw requestConflict("Too many refunds exist for this payment; review the payment in Stripe");
  }

  const succeeded = existing.data.filter((refund) => refund.status === "succeeded");
  const refundedAmount = succeeded.reduce((sum, refund) => sum + refund.amount, 0);
  if (refundedAmount >= targetAmount) {
    const latestRefund = succeeded[succeeded.length - 1];
    payment.refundId = latestRefund?.id || payment.refundId;
    payment.status = "refunded";
    payment.refundedAt = payment.refundedAt || new Date();
    await payment.save();
    return "refunded";
  }

  const activeRefund = existing.data.find((refund) =>
    ["pending", "requires_action"].includes(refund.status)
  );
  if (activeRefund) {
    payment.refundId = activeRefund.id;
    payment.status = "processing";
    await payment.save();
    return "refund_pending";
  }

  const refund = await stripe.refunds.create(
    {
      payment_intent: payment.providerPaymentId,
      amount: targetAmount - refundedAmount,
      reason: "requested_by_customer"
    },
    {
      idempotencyKey: `order-${request.type}-refund-${order._id}-${request.processingStartedAt.getTime()}`
    }
  );
  if (!["succeeded", "pending", "requires_action"].includes(refund.status)) {
    throw requestConflict(`Stripe could not issue the refund (${refund.status || "unknown status"})`);
  }

  payment.refundId = refund.id;
  if (refund.status === "succeeded") {
    payment.status = "refunded";
    payment.refundedAt = new Date();
    await payment.save();
    return "refunded";
  }
  payment.status = "processing";
  await payment.save();
  return "refund_pending";
};

const refundRazorpayPayment = async (order, payment, request) => {
  if (!payment.providerPaymentId) {
    throw requestConflict("The UPI payment is missing its payment reference");
  }
  const response = await fetchRazorpayRefunds(payment.providerPaymentId);
  const refunds = response.items || [];
  if (refunds.length >= 100) {
    throw requestConflict("Too many refunds exist for this payment; review it in Razorpay");
  }

  const processed = refunds.filter((refund) => refund.status === "processed");
  const refundedAmount = processed.reduce((sum, refund) => sum + refund.amount, 0);
  const targetAmount = Math.round(payment.amount * 100);
  if (refundedAmount >= targetAmount) {
    payment.refundId = processed[processed.length - 1]?.id || payment.refundId;
    payment.status = "refunded";
    payment.refundedAt = payment.refundedAt || new Date();
    await payment.save();
    return "refunded";
  }

  const activeRefund = refunds.find((refund) => refund.status === "pending");
  if (activeRefund) {
    payment.refundId = activeRefund.id;
    payment.status = "processing";
    await payment.save();
    return "refund_pending";
  }

  const refund = await createRazorpayRefund(
    payment.providerPaymentId,
    {
      amount: targetAmount - refundedAmount,
      speed: "normal",
      receipt: `${order._id}-${request.type}`,
      notes: { orderNumber: order.orderNumber, requestType: request.type }
    },
    `refund-${order._id}-${request.type}-${request.processingStartedAt.getTime()}`
  );
  if (!["processed", "pending"].includes(refund.status)) {
    throw requestConflict(`Razorpay could not issue the refund (${refund.status || "unknown status"})`);
  }

  payment.refundId = refund.id;
  if (refund.status === "processed") {
    payment.status = "refunded";
    payment.refundedAt = new Date();
    await payment.save();
    return "refunded";
  }
  payment.status = "processing";
  await payment.save();
  return "refund_pending";
};

const restoreCancelledInventory = async (order) => {
  const quantitiesByMedicine = new Map();
  for (const item of order.items) {
    const medicineId = item.medicine.toString();
    quantitiesByMedicine.set(
      medicineId,
      (quantitiesByMedicine.get(medicineId) || 0) + item.quantity
    );
  }

  for (const [medicineId, quantity] of quantitiesByMedicine) {
    const medicine = await Medicine.findById(medicineId)
      .select("+restockOperations")
      .lean();
    if (!medicine) {
      throw requestConflict(`Cannot restore stock because batch ${medicineId} no longer exists`);
    }
    if (medicine.restockOperations?.some(
      (operation) => operation.order.toString() === order._id.toString()
    )) {
      continue;
    }
    const result = await Medicine.updateOne(
      {
        _id: medicineId,
        "restockOperations.order": { $ne: order._id }
      },
      {
        $inc: { quantity },
        $push: { restockOperations: { order: order._id, quantity } }
      }
    );
    if (result.modifiedCount !== 1) {
      const current = await Medicine.findById(medicineId)
        .select("+restockOperations")
        .lean();
      if (!current?.restockOperations?.some(
        (operation) => operation.order.toString() === order._id.toString()
      )) {
        throw requestConflict(`Could not restore stock for batch ${medicineId}`);
      }
    }
  }
};

const resolveAdminOrderRequest = async (req, res, next) => {
  const field = requestFieldForType(req.params.requestType);
  if (!field) return invalidInput(res, "Choose cancellation or return");
  if (!mongoose.isValidObjectId(req.params.orderId)) {
    return res.status(404).json({ success: false, message: "Order not found" });
  }

  const { decision, note = "", offlineRefundConfirmed = false } = req.body || {};
  if (!["approve", "reject"].includes(decision)) {
    return invalidInput(res, "Choose approve or reject");
  }
  if (typeof note !== "string" || note.length > 500) {
    return invalidInput(res, "Resolution note must be 500 characters or fewer");
  }
  if (typeof offlineRefundConfirmed !== "boolean") {
    return invalidInput(res, "Offline refund confirmation must be true or false");
  }

  let order;
  try {
    const cutoff = new Date(Date.now() - 5 * 60 * 1000);
    order = await Order.findOneAndUpdate(
      {
        _id: req.params.orderId,
        $or: [
          { [`${field}.status`]: "pending" },
          {
            [`${field}.status`]: "processing",
            [`${field}.processingStartedAt`]: { $lt: cutoff }
          }
        ]
      },
      {
        $set: {
          [`${field}.status`]: "processing",
          [`${field}.processingStartedAt`]: new Date()
        }
      },
      { new: true }
    );
    if (!order) {
      return res.status(409).json({
        success: false,
        message: "This request is not pending or is already being handled"
      });
    }

    const request = order[field];
    if (decision === "reject") {
      request.status = "rejected";
      request.processingStartedAt = null;
      request.resolvedAt = new Date();
      request.resolvedBy = req.user.id;
      request.resolutionNote = note.trim();
      order.statusHistory.push({
        status: order.status,
        note: `${req.params.requestType === "cancellation" ? "Cancellation" : "Return"} request rejected${note.trim() ? `: ${note.trim()}` : ""}`,
        changedBy: req.user.id
      });
      await order.save();
      return res.json({ success: true, order });
    }

    const payment = await Payment.findOne({ order: order._id }).sort({ createdAt: -1 });
    if (!payment) throw requestConflict("No payment record was found for this order");

    if (req.params.requestType === "cancellation") {
      if (!["confirmed", "processing"].includes(order.status)) {
        throw requestConflict("This order has shipped and can no longer be cancelled");
      }
      if (
        payment.provider === "stripe" &&
        ["paid", "processing", "partially_refunded", "refunded"].includes(payment.status)
      ) {
        const refundStatus = await refundStripePayment(order, payment, {
          ...request.toObject(),
          type: "cancellation"
        });
        order.paymentStatus = refundStatus;
      } else if (
        payment.provider === "razorpay" &&
        ["paid", "processing", "partially_refunded", "refunded"].includes(payment.status)
      ) {
        const refundStatus = await refundRazorpayPayment(order, payment, {
          ...request.toObject(),
          type: "cancellation"
        });
        order.paymentStatus = refundStatus;
      } else if (payment.provider === "cod" && ["paid", "refunded"].includes(payment.status)) {
        if (payment.status === "refunded") {
          order.paymentStatus = "refunded";
        } else {
          if (!offlineRefundConfirmed) {
            throw Object.assign(
              new Error("Confirm that the cash refund was issued before approving this cancellation"),
              { statusCode: 400 }
            );
          }
          payment.status = "refunded";
          payment.refundedAt = new Date();
          await payment.save();
          order.paymentStatus = "refunded";
        }
      } else if (payment.provider === "cod" && payment.status === "pending") {
        payment.status = "cancelled";
        await payment.save();
        order.paymentStatus = "cancelled";
      } else if (payment.provider === "cod" && payment.status === "cancelled") {
        order.paymentStatus = "cancelled";
      } else {
        throw requestConflict("The payment state does not allow this order to be cancelled");
      }

      await restoreCancelledInventory(order);
      order.status = "cancelled";
    } else {
      if (order.status !== "delivered") {
        throw requestConflict("Only delivered orders can be returned");
      }
      if (
        payment.provider === "stripe" &&
        ["paid", "processing", "partially_refunded", "refunded"].includes(payment.status)
      ) {
        const refundStatus = await refundStripePayment(order, payment, {
          ...request.toObject(),
          type: "return"
        });
        order.paymentStatus = refundStatus;
      } else if (
        payment.provider === "razorpay" &&
        ["paid", "processing", "partially_refunded", "refunded"].includes(payment.status)
      ) {
        const refundStatus = await refundRazorpayPayment(order, payment, {
          ...request.toObject(),
          type: "return"
        });
        order.paymentStatus = refundStatus;
      } else if (payment.provider === "cod" && ["paid", "refunded"].includes(payment.status)) {
        if (payment.status !== "refunded") {
          if (!offlineRefundConfirmed) {
            throw Object.assign(
              new Error("Confirm that the cash refund was issued before approving this return"),
              { statusCode: 400 }
            );
          }
          payment.status = "refunded";
          payment.refundedAt = new Date();
          await payment.save();
        }
        order.paymentStatus = "refunded";
      } else {
        throw requestConflict("The payment state does not allow this return to be approved");
      }
      order.status = "returned";
    }

    request.status = "approved";
    request.processingStartedAt = null;
    request.resolvedAt = new Date();
    request.resolvedBy = req.user.id;
    request.resolutionNote = note.trim();
    order.statusHistory.push({
      status: order.status,
      note: `${req.params.requestType === "cancellation" ? "Cancellation" : "Return"} approved${note.trim() ? `: ${note.trim()}` : ""}`,
      changedBy: req.user.id
    });
    await order.save();

    if (req.params.requestType === "cancellation") {
      try {
        await Medicine.updateMany(
          { "restockOperations.order": order._id },
          { $pull: { restockOperations: { order: order._id } } }
        );
      } catch (cleanupError) {
        console.error(
          `Could not clear temporary stock-restoration markers for order ${order.orderNumber}:`,
          cleanupError.message
        );
      }
    }
    return res.json({ success: true, order });
  } catch (error) {
    if (order?._id) {
      await Order.updateOne(
        { _id: order._id, [`${field}.status`]: "processing" },
        {
          $set: {
            [`${field}.status`]: "pending",
            [`${field}.processingStartedAt`]: null
          }
        }
      );
    }
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    return next(error);
  }
};

const getCouponPayload = (body, existing) => {
  const value = (key, fallback) => body[key] === undefined ? fallback : body[key];
  const code = value("code", existing?.code || "");
  const description = value("description", existing?.description || "");
  const discountType = value("discountType", existing?.discountType);
  const discountValue = Number(value("discountValue", existing?.discountValue));
  const maximumDiscountAmount = value("maximumDiscountAmount", existing?.maximumDiscountAmount ?? null);
  const minimumOrderAmount = Number(value("minimumOrderAmount", existing?.minimumOrderAmount ?? 0));
  const startsAt = value("startsAt", existing?.startsAt || new Date());
  const endsAt = value("endsAt", existing?.endsAt || null);
  const maxRedemptions = value("maxRedemptions", existing?.maxRedemptions ?? null);
  const maxRedemptionsPerUser = Number(value("maxRedemptionsPerUser", existing?.maxRedemptionsPerUser ?? 1));
  const isActive = value("isActive", existing?.isActive ?? true);
  const applicableCategories = value("applicableCategories", existing?.applicableCategories || []);
  const applicableMedicines = value("applicableMedicines", existing?.applicableMedicines || []);

  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(code.trim())) {
    throw inputError("Coupon code may contain only letters, numbers, underscores, and hyphens");
  }
  if (typeof description !== "string" || description.length > 500) throw inputError("Coupon description must be 500 characters or fewer");
  if (!["percentage", "fixed"].includes(discountType)) throw inputError("Choose percentage or fixed discount");
  if (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === "percentage" && discountValue > 100)) {
    throw inputError("Enter a valid discount amount (percentage cannot exceed 100)");
  }
  const maxDiscount = maximumDiscountAmount === "" || maximumDiscountAmount === null ? null : Number(maximumDiscountAmount);
  if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount < 0)) throw inputError("Maximum discount must be zero or greater");
  if (!Number.isFinite(minimumOrderAmount) || minimumOrderAmount < 0) throw inputError("Minimum order amount must be zero or greater");
  const startDate = new Date(startsAt);
  const endDate = endsAt === "" || endsAt === null ? null : new Date(endsAt);
  if (Number.isNaN(startDate.getTime()) || (endDate && Number.isNaN(endDate.getTime()))) throw inputError("Enter valid coupon dates");
  if (endDate && endDate <= startDate) throw inputError("Coupon end date must be after its start date");
  const maxUses = maxRedemptions === "" || maxRedemptions === null ? null : Number(maxRedemptions);
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) throw inputError("Maximum redemptions must be a positive whole number");
  if (!Number.isInteger(maxRedemptionsPerUser) || maxRedemptionsPerUser < 1) throw inputError("Per-customer redemption limit must be a positive whole number");
  if (typeof isActive !== "boolean") throw inputError("Coupon active status must be true or false");
  if (!Array.isArray(applicableCategories) || !Array.isArray(applicableMedicines)) throw inputError("Coupon product/category scopes must be lists");
  if ([...applicableCategories, ...applicableMedicines].some((id) => !mongoose.isValidObjectId(id))) {
    throw inputError("Choose valid products and categories for the coupon");
  }

  return {
    code: code.trim().toUpperCase(),
    description: description.trim(),
    discountType,
    discountValue,
    maximumDiscountAmount: maxDiscount,
    minimumOrderAmount,
    startsAt: startDate,
    endsAt: endDate,
    maxRedemptions: maxUses,
    maxRedemptionsPerUser,
    applicableCategories,
    applicableMedicines,
    isActive
  };
};

const listCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find()
      .populate("applicableCategories", "name")
      .populate("applicableMedicines", "name")
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, coupons });
  } catch (error) {
    return next(error);
  }
};

const createCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.create(getCouponPayload(req.body || {}));
    return res.status(201).json({ success: true, coupon });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "Coupon code already exists" });
    if (error.statusCode === 400) return invalidInput(res, error.message);
    return next(error);
  }
};

const updateCoupon = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.couponId)) return res.status(404).json({ success: false, message: "Coupon not found" });
    const coupon = await Coupon.findById(req.params.couponId);
    if (!coupon) return res.status(404).json({ success: false, message: "Coupon not found" });
    Object.assign(coupon, getCouponPayload(req.body || {}, coupon));
    await coupon.save();
    return res.json({ success: true, coupon });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "Coupon code already exists" });
    if (error.statusCode === 400) return invalidInput(res, error.message);
    return next(error);
  }
};

const deactivateCoupon = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.couponId)) return res.status(404).json({ success: false, message: "Coupon not found" });
    const coupon = await Coupon.findByIdAndUpdate(
      req.params.couponId,
      { $set: { isActive: false } },
      { new: true, runValidators: true }
    );
    if (!coupon) return res.status(404).json({ success: false, message: "Coupon not found" });
    return res.json({ success: true, coupon });
  } catch (error) {
    return next(error);
  }
};

const listReviews = async (req, res, next) => {
  try {
    const { page, limit, skip } = pageOptions(req.query);
    const filter = {};
    if (req.query.status) {
      if (!reviewStatuses.includes(req.query.status)) return invalidInput(res, "Choose a valid review status");
      filter.status = req.query.status;
    }
    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .populate("user", "name email")
        .populate("medicine", "name genericName category")
        .populate("order", "orderNumber")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments(filter)
    ]);
    return res.json({ success: true, reviews, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    return next(error);
  }
};

const moderateReview = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.reviewId)) return res.status(404).json({ success: false, message: "Review not found" });
    const { status, moderationNote = "" } = req.body || {};
    if (!["approved", "rejected"].includes(status)) return invalidInput(res, "Choose approved or rejected");
    if (typeof moderationNote !== "string" || moderationNote.length > 500) return invalidInput(res, "Moderation note must be 500 characters or fewer");
    const review = await Review.findById(req.params.reviewId);
    if (!review) return res.status(404).json({ success: false, message: "Review not found" });
    review.status = status;
    review.moderationNote = moderationNote.trim();
    review.moderatedBy = req.user.id;
    review.moderatedAt = new Date();
    await review.save();
    return res.json({ success: true, review });
  } catch (error) {
    return next(error);
  }
};

const createAdminReview = async (req, res, next) => {
  try {
    const {
      medicineId,
      rating,
      title = "",
      comment,
      status = "pending",
      verifiedPurchase = false,
      moderationNote = ""
    } = req.body || {};

    if (!mongoose.isValidObjectId(medicineId)) {
      return invalidInput(res, "Choose a valid product");
    }
    if (!Number.isInteger(Number(rating)) || Number(rating) < 1 || Number(rating) > 5) {
      return invalidInput(res, "Rating must be a whole number from 1 to 5");
    }
    if (typeof title !== "string" || title.trim().length > 120) {
      return invalidInput(res, "Review title must be 120 characters or fewer");
    }
    if (typeof comment !== "string" || comment.trim().length < 5 || comment.trim().length > 3000) {
      return invalidInput(res, "Review comment must be between 5 and 3000 characters");
    }
    if (!reviewStatuses.includes(status)) {
      return invalidInput(res, "Choose a valid review status");
    }
    if (typeof verifiedPurchase !== "boolean") {
      return invalidInput(res, "Verified purchase must be true or false");
    }
    if (typeof moderationNote !== "string" || moderationNote.length > 500) {
      return invalidInput(res, "Moderation note must be 500 characters or fewer");
    }

    const medicine = await Medicine.findOne({ _id: medicineId, isActive: true }).select("_id name");
    if (!medicine) return res.status(404).json({ success: false, message: "Product not found" });

    const existing = await Review.findOne({ medicine: medicine._id, user: req.user.id });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This administrator already has a review for the selected product"
      });
    }

    const shouldModerate = status !== "pending";
    const review = await Review.create({
      medicine: medicine._id,
      user: req.user.id,
      rating: Number(rating),
      title: title.trim(),
      comment: comment.trim(),
      status,
      verifiedPurchase,
      moderationNote: moderationNote.trim(),
      moderatedBy: shouldModerate ? req.user.id : null,
      moderatedAt: shouldModerate ? new Date() : undefined
    });

    await review.populate([
      { path: "user", select: "name email" },
      { path: "medicine", select: "name genericName category" }
    ]);

    return res.status(201).json({ success: true, review });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This administrator already has a review for the selected product"
      });
    }
    if (error.statusCode === 400) return invalidInput(res, error.message);
    return next(error);
  }
};

export {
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
};
