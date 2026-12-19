import { randomBytes } from "node:crypto";
import mongoose from "mongoose";

import Cart from "../models/Cart.js";
import Coupon from "../models/Coupon.js";
import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import Payment from "../models/Payment.js";
import User from "../models/User.js";
import { sendOrderConfirmationEmail } from "../services/emailService.js";
import {
  checkoutError,
  createCheckoutQuote
} from "../services/checkoutService.js";
import { getProductIdentityMatch } from "../services/customerCatalog.js";
import {
  captureRazorpayPayment,
  createRazorpayOrder as createProviderOrder,
  createRazorpayRefund,
  fetchRazorpayPayment,
  getRazorpayKeyId,
  verifyRazorpayPaymentSignature
} from "../services/razorpayService.js";
import { getStripeClient } from "../services/stripeClient.js";

const isCheckoutError = (error) =>
  Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500;

const createOrderNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `PH-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
};

const getCustomer = async (userId) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive || !user.emailVerified) {
    throw checkoutError(403, "An active, verified customer account is required");
  }
  return user;
};

const getCustomerNote = (value) => {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.trim().length > 1000) {
    throw checkoutError(400, "Order note must be 1000 characters or fewer");
  }
  return value.trim();
};

const createPendingOrder = async (quote, customer, customerNote) =>
  Order.create({
    orderNumber: createOrderNumber(),
    user: customer._id,
    items: quote.lines.map((line) => ({
      medicine: line.product._id,
      name: line.product.name,
      genericName: line.product.genericName || "",
      batchNumber: "PAYMENT_PENDING",
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal
    })),
    cartItemsSnapshot: quote.cart.items.map((item) => ({
      medicine: item.medicine,
      quantity: item.quantity
    })),
    shippingAddress: quote.shippingAddress,
    shippingMethod: quote.shippingMethod,
    coupon: quote.coupon?._id || null,
    couponCode: quote.couponCode,
    subtotal: quote.subtotal,
    discountAmount: quote.discountAmount,
    shippingAmount: quote.shippingAmount,
    taxAmount: quote.taxAmount,
    totalAmount: quote.totalAmount,
    currency: quote.currency,
    status: "pending",
    paymentStatus: "pending",
    customerNote,
    statusHistory: [{ status: "pending", note: "Checkout started", changedBy: customer._id }]
  });

const allocateInventory = async (order, allocations) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const orderItems = [];

  for (const item of order.items) {
    const sourceMedicine = await Medicine.findById(item.medicine).lean();
    if (!sourceMedicine) {
      throw checkoutError(409, `${item.name} is no longer available`, "PRODUCT_UNAVAILABLE");
    }
    const batches = await Medicine.find({
      ...getProductIdentityMatch(sourceMedicine),
      isActive: true,
      quantity: { $gt: 0 },
      expiryDate: { $gte: today }
    })
      .sort({ expiryDate: 1, sellingPrice: 1, _id: 1 })
      .lean();

    let remaining = item.quantity;
    for (const batch of batches) {
      if (remaining === 0) break;
      const quantity = Math.min(remaining, batch.quantity);
      const updated = await Medicine.updateOne(
        {
          _id: batch._id,
          isActive: true,
          quantity: { $gte: quantity },
          expiryDate: { $gte: today }
        },
        { $inc: { quantity: -quantity } }
      );
      if (updated.modifiedCount !== 1) continue;

      allocations.push({ medicineId: batch._id, quantity });
      orderItems.push({
        medicine: batch._id,
        name: item.name,
        genericName: item.genericName,
        batchNumber: batch.batchNumber,
        quantity,
        unitPrice: item.unitPrice,
        lineTotal: Math.round(item.unitPrice * quantity * 100) / 100
      });
      remaining -= quantity;
    }

    if (remaining > 0) {
      throw checkoutError(
        409,
        `Stock changed during checkout. Remove or reduce ${item.name} and try again.`,
        "INSUFFICIENT_STOCK"
      );
    }
  }

  return orderItems;
};

const restoreInventory = async (allocations) => {
  for (const allocation of allocations) {
    await Medicine.updateOne(
      { _id: allocation.medicineId },
      { $inc: { quantity: allocation.quantity } }
    );
  }
};

const reserveCouponRedemption = async (order) => {
  if (!order.coupon) return false;
  const coupon = await Coupon.findById(order.coupon);
  if (!coupon) {
    throw checkoutError(409, "The applied coupon is no longer available", "COUPON_UNAVAILABLE");
  }

  const priorUses = await Order.countDocuments({
    _id: { $ne: order._id },
    user: order.user,
    coupon: coupon._id,
    status: {
      $in: ["confirmed", "processing", "shipped", "delivered", "return_requested", "returned"]
    }
  });
  if (priorUses >= coupon.maxRedemptionsPerUser) {
    throw checkoutError(409, "This coupon has already been used the maximum number of times");
  }

  const filter = { _id: coupon._id };
  if (coupon.maxRedemptions !== null) {
    filter.redemptionCount = { $lt: coupon.maxRedemptions };
  }
  const updated = await Coupon.updateOne(filter, { $inc: { redemptionCount: 1 } });
  if (updated.modifiedCount !== 1) {
    throw checkoutError(409, "This coupon has reached its redemption limit");
  }
  return true;
};

const rollbackCouponRedemption = async (order) => {
  if (!order.coupon) return;
  await Coupon.updateOne(
    { _id: order.coupon, redemptionCount: { $gt: 0 } },
    { $inc: { redemptionCount: -1 } }
  );
};

const removePurchasedCartItems = async (order) => {
  const cart = await Cart.findOne({ user: order.user });
  if (!cart || order.cartItemsSnapshot.length === 0) return;

  const purchasedQuantities = new Map(
    order.cartItemsSnapshot.map((item) => [item.medicine.toString(), item.quantity])
  );
  const remainingItems = [];
  for (const item of cart.items) {
    const purchasedQuantity = purchasedQuantities.get(item.medicine.toString());
    if (purchasedQuantity === undefined) {
      remainingItems.push(item);
      continue;
    }

    purchasedQuantities.delete(item.medicine.toString());
    const remainingQuantity = item.quantity - purchasedQuantity;
    if (remainingQuantity > 0) {
      remainingItems.push({ medicine: item.medicine, quantity: remainingQuantity });
    } else if (item.quantity < purchasedQuantity) {
      remainingItems.push(item);
    }
  }

  if (remainingItems.length === cart.items.length &&
      remainingItems.every((item, index) =>
        item.medicine.toString() === cart.items[index].medicine.toString() &&
        item.quantity === cart.items[index].quantity
      )) {
    return;
  }

  const result = await Cart.updateOne(
    { _id: cart._id, __v: cart.__v },
    { $set: { items: remainingItems }, $inc: { __v: 1 } }
  );
  if (result.modifiedCount !== 1) {
    console.warn(`Cart changed during order ${order.orderNumber}; preserving the updated cart`);
  }
};

const sendOrderEmail = async (order, customer) => {
  try {
    await sendOrderConfirmationEmail(customer, order);
  } catch (error) {
    console.error(`Order confirmation email failed for ${order.orderNumber}:`, error.message);
  }
};

const finalizeOrder = async ({
  orderId,
  payment,
  paid,
  stripePaymentIntent,
  razorpayPaymentId
}) => {
  let order = await Order.findById(orderId);
  if (!order) throw checkoutError(404, "Order not found");

  if (paid && payment.status !== "refunded") {
    const latestPayment = await Payment.findById(payment._id).select("status refundedAt");
    if (latestPayment) {
      payment.status = latestPayment.status;
      payment.refundedAt = latestPayment.refundedAt;
    }
  }
  if (
    paid &&
    ["refunded", "processing"].includes(payment.status) &&
    order.status !== "confirmed"
  ) {
    const refundPending = payment.status === "processing";
    const paymentStatus = refundPending ? "refund_pending" : "refunded";
    if (order.status !== "cancelled" || order.paymentStatus !== paymentStatus) {
      order.status = "cancelled";
      order.paymentStatus = paymentStatus;
      order.statusHistory.push({
        status: "cancelled",
        note: refundPending
          ? "Checkout could not be fulfilled; refund is processing"
          : "Checkout fulfillment failed after payment; refund issued",
        changedBy: order.user
      });
      await order.save();
    }
    return { order, refunded: true, refundPending };
  }
  if (
    order.status === "cancelled" &&
    ["refunded", "refund_pending"].includes(order.paymentStatus)
  ) {
    if (payment.status !== "refunded") {
      payment.status = order.paymentStatus === "refund_pending" ? "processing" : "refunded";
      if (payment.status === "refunded") {
        payment.refundedAt = payment.refundedAt || new Date();
      }
      await payment.save();
    }
    return { order, refunded: true, refundPending: order.paymentStatus === "refund_pending" };
  }
  if (order.status === "confirmed" && (!paid || order.paymentStatus === "paid")) {
    if (paid && payment.status !== "paid") {
      payment.status = "paid";
      payment.paidAt = payment.paidAt || new Date();
      await payment.save();
    }
    return { order, refunded: false };
  }

  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending" },
    { $set: { status: "processing" } },
    { new: true }
  );
  if (!claimed) {
    order = await Order.findById(orderId);
    if (order?.status === "confirmed" && (!paid || order.paymentStatus === "paid")) {
      return { order, refunded: false };
    }
    if (order?.status === "cancelled" && order.paymentStatus === "refunded") {
      if (payment.status !== "refunded") {
        payment.status = "refunded";
        payment.refundedAt = payment.refundedAt || new Date();
        await payment.save();
      }
      return { order, refunded: true };
    }
    if (order?.status === "processing") {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        order = await Order.findById(orderId);
        if (order?.status !== "processing") break;
      }
      if (order?.status === "confirmed" && (!paid || order.paymentStatus === "paid")) {
        return { order, refunded: false };
      }
      if (order?.status === "cancelled" && order.paymentStatus === "refunded") {
        if (payment.status !== "refunded") {
          payment.status = "refunded";
          payment.refundedAt = payment.refundedAt || new Date();
          await payment.save();
        }
        return { order, refunded: true };
      }
    }
    throw checkoutError(409, "This order is already being processed");
  }
  order = claimed;

  const pendingItems = order.items.map((item) => item.toObject());
  const pendingHistoryLength = order.statusHistory.length;
  const allocations = [];
  let couponReserved = false;
  let orderSaved = false;
  try {
    couponReserved = await reserveCouponRedemption(order);
    const allocatedItems = await allocateInventory(order, allocations);
    order.items = allocatedItems;
    order.status = "confirmed";
    order.paymentStatus = paid ? "paid" : "pending";
    order.statusHistory.push({
      status: "confirmed",
      note: paid
        ? (payment.provider === "razorpay" ? "UPI payment confirmed" : "Stripe payment confirmed")
        : "Cash on delivery selected",
      changedBy: order.user
    });
    await order.save();
    orderSaved = true;
  } catch (error) {
    if (orderSaved) throw error;

    await restoreInventory(allocations);
    if (couponReserved) await rollbackCouponRedemption(order);
    order.items = pendingItems;
    order.statusHistory.splice(pendingHistoryLength);

    if (isCheckoutError(error)) {
      if (paid && (stripePaymentIntent || razorpayPaymentId)) {
        try {
          if (stripePaymentIntent) {
            await getStripeClient().refunds.create(
              {
                payment_intent: stripePaymentIntent.id,
                reason: "customer_request"
              },
              { idempotencyKey: `stock-refund-${order._id}` }
            );
          } else {
            const refund = await createRazorpayRefund(
              razorpayPaymentId,
              {
                amount: Math.round(payment.amount * 100),
                speed: "normal",
                receipt: `stock-${order._id}`,
                notes: { orderId: order._id.toString() }
              },
              `stock-refund-${order._id}`
            );
            if (!["processed", "pending"].includes(refund.status)) {
              throw checkoutError(
                502,
                `Razorpay could not refund the payment (${refund.status || "unknown status"})`
              );
            }
            payment.refundId = refund.id;
            payment.status = refund.status === "processed" ? "refunded" : "processing";
          }
        } catch (refundError) {
          order.status = "pending";
          await order.save();
          throw refundError;
        }

        if (stripePaymentIntent) {
          payment.status = "refunded";
          payment.refundedAt = new Date();
        } else if (payment.status === "refunded") {
          payment.refundedAt = new Date();
        }
        payment.failureCode = error.code || "CHECKOUT_FINALIZATION_FAILED";
        payment.failureMessage = error.message.slice(0, 500);
        try {
          await payment.save();
        } catch (saveError) {
          order.status = "pending";
          await order.save();
          throw saveError;
        }
        order.status = "cancelled";
        order.paymentStatus = payment.status === "processing" ? "refund_pending" : "refunded";
        order.statusHistory.push({
          status: "cancelled",
          note: payment.status === "processing"
            ? "Inventory or coupon validation failed after payment; refund is processing"
            : "Inventory or coupon validation failed after payment; refund issued",
          changedBy: order.user
        });
        try {
          await order.save();
        } catch (saveError) {
          order.statusHistory.pop();
          order.status = "pending";
          await order.save();
          throw saveError;
        }
        return {
          order,
          refunded: true,
          refundPending: payment.status === "processing"
        };
      }

      order.status = "cancelled";
      order.paymentStatus = "failed";
      order.statusHistory.push({
        status: "cancelled",
        note: error.message.slice(0, 500),
        changedBy: order.user
      });
      await order.save();
      payment.status = "failed";
      payment.failureCode = error.code || "CHECKOUT_FINALIZATION_FAILED";
      payment.failureMessage = error.message.slice(0, 500);
      await payment.save();
      throw error;
    }

    order.status = "pending";
    await order.save();
    throw error;
  }

  payment.status = paid ? "paid" : "pending";
  if (paid) payment.paidAt = new Date();
  await payment.save();
  try {
    await removePurchasedCartItems(order);
  } catch (error) {
    console.error(`Could not update cart after order ${order.orderNumber}:`, error.message);
  }
  const customer = await User.findById(order.user);
  if (customer) await sendOrderEmail(order, customer);
  return { order, refunded: false };
};

const validateClientIdempotencyKey = (value) => {
  if (
    typeof value !== "string" ||
    value.length < 8 ||
    value.length > 100 ||
    !/^[a-zA-Z0-9._:-]+$/.test(value)
  ) {
    throw checkoutError(400, "A valid checkout idempotency key is required");
  }
  return value;
};

const formatOrderResponse = async (order) => {
  const payment = await Payment.findOne({ order: order._id })
    .sort({ createdAt: -1 })
    .select("provider status");
  const returnRequest = order.returnRequest?.toObject
    ? order.returnRequest.toObject()
    : order.returnRequest || { status: "none" };
  const cancellationRequest = order.cancellationRequest?.toObject
    ? order.cancellationRequest.toObject()
    : order.cancellationRequest || { status: "none" };
  const deliveredAt = order.deliveredAt || (order.statusHistory || [])
    .find((event) => event.status === "delivered")?.changedAt;
  const returnWindowDays = Number(process.env.RETURN_WINDOW_DAYS || 7);
  if (!Number.isInteger(returnWindowDays) || returnWindowDays < 1 || returnWindowDays > 90) {
    throw checkoutError(500, "RETURN_WINDOW_DAYS must be a whole number between 1 and 90");
  }
  const returnWindowOpen = Boolean(
    deliveredAt &&
    Date.now() <= new Date(deliveredAt).getTime() + returnWindowDays * 24 * 60 * 60 * 1000
  );
  return {
    id: order._id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: payment?.provider || "",
    cancellationRequest,
    returnRequest,
    returnRequestEligible:
      order.status === "delivered" &&
      returnWindowOpen &&
      !["pending", "processing", "approved"].includes(returnRequest.status),
    statusHistory: order.statusHistory,
    items: order.items,
    shippingAddress: order.shippingAddress,
    shippingMethod: order.shippingMethod,
    trackingNumber: order.trackingNumber,
    couponCode: order.couponCode,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    shippingAmount: order.shippingAmount,
    taxAmount: order.taxAmount,
    totalAmount: order.totalAmount,
    currency: order.currency,
    createdAt: order.createdAt
  };
};

export const getCheckoutQuote = async (req, res, next) => {
  try {
    const customer = await getCustomer(req.user.id);
    const quote = await createCheckoutQuote({
      user: customer,
      input: req.body || {}
    });
    return res.json({ success: true, quote: quote.publicQuote });
  } catch (error) {
    return next(error);
  }
};

export const createRazorpayOrder = async (req, res, next) => {
  try {
    const keyId = getRazorpayKeyId();
    const customer = await getCustomer(req.user.id);
    const clientKey = validateClientIdempotencyKey(req.body?.idempotencyKey);
    const idempotencyKey = `upi-${customer._id}-${clientKey}`;
    let payment = await Payment.findOne({
      user: customer._id,
      provider: "razorpay",
      idempotencyKey
    });
    let order;
    let created = false;

    if (payment) {
      order = await Order.findById(payment.order);
      if (!order || order.status === "cancelled") {
        return res.status(409).json({
          success: false,
          message: "This checkout attempt can no longer be used"
        });
      }
      if (order.status === "confirmed") {
        return res.json({
          success: true,
          order: await formatOrderResponse(order)
        });
      }
    } else {
      const quote = await createCheckoutQuote({
        user: customer,
        input: req.body || {}
      });
      if (quote.currency !== "INR") {
        throw checkoutError(400, "Razorpay UPI checkout only supports INR");
      }
      order = await createPendingOrder(
        quote,
        customer,
        getCustomerNote(req.body?.customerNote)
      );
      try {
        payment = await Payment.create({
          order: order._id,
          user: customer._id,
          provider: "razorpay",
          status: "pending",
          amount: quote.totalAmount,
          currency: quote.currency,
          idempotencyKey
        });
        created = true;
      } catch (error) {
        await Order.deleteOne({ _id: order._id });
        if (error.code !== 11000) throw error;
        payment = await Payment.findOne({
          user: customer._id,
          provider: "razorpay",
          idempotencyKey
        });
        if (!payment) throw error;
        order = await Order.findById(payment.order);
        if (!order) throw error;
      }
    }

    if (!payment.providerOrderId) {
      const providerOrder = await createProviderOrder({
        amount: Math.round(order.totalAmount * 100),
        currency: order.currency,
        receipt: order.orderNumber,
        notes: {
          appOrderId: order._id.toString(),
          userId: customer._id.toString()
        }
      });
      payment.providerOrderId = providerOrder.id;
      await payment.save();
    }

    return res.status(created ? 201 : 200).json({
      success: true,
      orderId: order._id,
      orderNumber: order.orderNumber,
      razorpayOrderId: payment.providerOrderId,
      amount: Math.round(order.totalAmount * 100),
      currency: order.currency,
      keyId
    });
  } catch (error) {
    return next(error);
  }
};

const refundRejectedRazorpayPayment = async (payment, providerPayment, reason) => {
  const refund = await createRazorpayRefund(
    providerPayment.id,
    {
      amount: providerPayment.amount,
      speed: "normal",
      receipt: `reject-${payment._id}`,
      notes: { orderId: payment.order.toString(), reason }
    },
    `reject-payment-${payment._id}`
  );
  if (!["processed", "pending"].includes(refund.status)) {
    throw checkoutError(
      502,
      `Razorpay could not refund the unsupported payment (${refund.status || "unknown status"})`
    );
  }

  payment.providerPaymentId = providerPayment.id;
  payment.refundId = refund.id;
  payment.status = refund.status === "processed" ? "refunded" : "processing";
  payment.failureCode = "UPI_PAYMENT_VALIDATION_FAILED";
  payment.failureMessage = reason;
  if (payment.status === "refunded") payment.refundedAt = new Date();
  await payment.save();
  await finalizeOrder({
    orderId: payment.order,
    payment,
    paid: true,
    razorpayPaymentId: providerPayment.id
  });

  const refundPending = payment.status === "processing";
  throw checkoutError(
    409,
    refundPending
      ? "This payment did not meet UPI checkout requirements. A refund is processing."
      : "This payment did not meet UPI checkout requirements. A refund was issued.",
    refundPending ? "PAYMENT_REFUND_PENDING" : "PAYMENT_REFUNDED"
  );
};

export const confirmRazorpayCheckout = async (req, res, next) => {
  try {
    getRazorpayKeyId();
    const {
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature
    } = req.body || {};
    if (
      typeof razorpayOrderId !== "string" ||
      !/^order_[A-Za-z0-9]+$/.test(razorpayOrderId) ||
      typeof razorpayPaymentId !== "string" ||
      !/^pay_[A-Za-z0-9]+$/.test(razorpayPaymentId)
    ) {
      throw checkoutError(400, "Valid Razorpay UPI payment details are required");
    }

    const payment = await Payment.findOne({
      user: req.user.id,
      provider: "razorpay",
      providerOrderId: razorpayOrderId
    });
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "UPI payment session not found"
      });
    }
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!verifyRazorpayPaymentSignature(
      payment.providerOrderId,
      razorpayPaymentId,
      razorpaySignature,
      keySecret
    )) {
      throw checkoutError(400, "Razorpay payment signature is invalid");
    }

    let providerPayment = await fetchRazorpayPayment(razorpayPaymentId);
    if (providerPayment.order_id !== payment.providerOrderId) {
      throw checkoutError(400, "Razorpay payment details do not match this order");
    }
    const amountOrCurrencyMismatch =
      providerPayment.amount !== Math.round(payment.amount * 100) ||
      providerPayment.currency !== payment.currency;
    if (amountOrCurrencyMismatch && providerPayment.status === "captured" && providerPayment.captured) {
      await refundRejectedRazorpayPayment(
        payment,
        providerPayment,
        "Captured payment amount or currency did not match the order"
      );
    }
    if (amountOrCurrencyMismatch) {
      throw checkoutError(400, "Razorpay payment details do not match this order");
    }
    if (providerPayment.method !== "upi") {
      if (providerPayment.status === "captured" && providerPayment.captured) {
        await refundRejectedRazorpayPayment(
          payment,
          providerPayment,
          "Only UPI payments are accepted for this order"
        );
      }
      throw checkoutError(400, "Only UPI payments are accepted for this order");
    }
    if (providerPayment.status === "authorized" && !providerPayment.captured) {
      await captureRazorpayPayment(
        razorpayPaymentId,
        Math.round(payment.amount * 100),
        payment.currency
      );
      providerPayment = await fetchRazorpayPayment(razorpayPaymentId);
    }
    if (providerPayment.status !== "captured" || !providerPayment.captured) {
      throw checkoutError(
        409,
        "UPI payment has not been captured yet. Please wait and retry.",
        "PAYMENT_NOT_CAPTURED"
      );
    }

    payment.providerPaymentId = razorpayPaymentId;
    await payment.save();
    const result = await finalizeOrder({
      orderId: payment.order,
      payment,
      paid: true,
      razorpayPaymentId
    });
    if (result.refunded) {
      const refundPending = result.refundPending;
      return res.status(409).json({
        success: false,
        code: refundPending ? "PAYMENT_REFUND_PENDING" : "PAYMENT_REFUNDED",
        message: refundPending
          ? "Stock changed after payment. Your refund is being processed."
          : "Stock changed after payment. A refund was issued; please place the order again."
      });
    }

    return res.json({
      success: true,
      order: await formatOrderResponse(result.order)
    });
  } catch (error) {
    return next(error);
  }
};

export const createStripePaymentIntent = async (req, res, next) => {
  let order;
  let payment;
  try {
    const stripe = getStripeClient();
    const customer = await getCustomer(req.user.id);
    const clientKey = validateClientIdempotencyKey(req.body?.idempotencyKey);
    const idempotencyKey = `checkout-${customer._id}-${clientKey}`;
    const previousPayment = await Payment.findOne({
      user: customer._id,
      provider: "stripe",
      idempotencyKey
    });

    if (previousPayment) {
      order = await Order.findById(previousPayment.order);
      if (!order) {
        return res.status(409).json({
          success: false,
          message: "This checkout attempt can no longer be used"
        });
      }
      if (order.status === "cancelled" && previousPayment.status === "refunded") {
        return res.json({
          success: true,
          order: await formatOrderResponse(order)
        });
      }
      if (order.status === "cancelled") {
        return res.status(409).json({
          success: false,
          message: "This checkout attempt can no longer be used"
        });
      }
      if (order.status === "confirmed") {
        return res.json({
          success: true,
          order: await formatOrderResponse(order)
        });
      }
      payment = previousPayment;
    } else {
      const quote = await createCheckoutQuote({
        user: customer,
        input: req.body || {}
      });
      order = await createPendingOrder(
        quote,
        customer,
        getCustomerNote(req.body?.customerNote)
      );
      try {
        payment = await Payment.create({
          order: order._id,
          user: customer._id,
          provider: "stripe",
          status: "pending",
          amount: quote.totalAmount,
          currency: quote.currency,
          idempotencyKey
        });
      } catch (error) {
        await Order.deleteOne({ _id: order._id });
        if (error.code !== 11000) throw error;
        payment = await Payment.findOne({
          user: customer._id,
          provider: "stripe",
          idempotencyKey
        });
        if (!payment) throw error;
        order = await Order.findById(payment.order);
        if (!order) throw error;
      }
    }

    let intent = payment.providerPaymentId
      ? await stripe.paymentIntents.retrieve(payment.providerPaymentId)
      : null;
    if (!intent) {
      intent = await stripe.paymentIntents.create(
        {
          amount: Math.round(order.totalAmount * 100),
          currency: order.currency.toLowerCase(),
          automatic_payment_methods: { enabled: true },
          description: `PharmaCare order ${order.orderNumber}`,
          receipt_email: customer.email,
          metadata: {
            orderId: order._id.toString(),
            userId: customer._id.toString()
          }
        },
        { idempotencyKey }
      );
      payment.providerPaymentId = intent.id;
      await payment.save();
    }

    if (!intent.client_secret) {
      return res.status(409).json({
        success: false,
        message: "Stripe did not return a usable payment session"
      });
    }
    if (intent.status === "canceled") {
      return res.status(409).json({
        success: false,
        message: "This payment session was cancelled. Start checkout again."
      });
    }
    if (intent.status === "succeeded") {
      const result = await finalizeOrder({
        orderId: order._id,
        payment,
        paid: true,
        stripePaymentIntent: intent
      });
      if (result.refunded) {
        return res.status(409).json({
          success: false,
          code: "PAYMENT_REFUNDED",
          message: "Stock changed after payment. A refund has been issued; please place the order again."
        });
      }
      return res.json({
        success: true,
        order: await formatOrderResponse(result.order)
      });
    }
    return res.json({
      success: true,
      orderId: order._id,
      orderNumber: order.orderNumber,
      paymentIntentId: intent.id,
      clientSecret: intent.client_secret
    });
  } catch (error) {
    return next(error);
  }
};

export const confirmStripeCheckout = async (req, res, next) => {
  try {
    const paymentIntentId = req.body?.paymentIntentId;
    if (typeof paymentIntentId !== "string" || !paymentIntentId.startsWith("pi_")) {
      return res.status(400).json({
        success: false,
        message: "A valid Stripe payment intent ID is required"
      });
    }

    const payment = await Payment.findOne({
      provider: "stripe",
      providerPaymentId: paymentIntentId,
      user: req.user.id
    });
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment session not found"
      });
    }

    const stripe = getStripeClient();
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    const order = await Order.findById(payment.order);
    if (
      !order ||
      intent.metadata.orderId !== order._id.toString() ||
      intent.metadata.userId !== req.user.id.toString() ||
      intent.amount !== Math.round(payment.amount * 100) ||
      intent.currency.toUpperCase() !== payment.currency
    ) {
      return res.status(400).json({
        success: false,
        message: "Stripe payment details do not match this order"
      });
    }
    if (intent.status !== "succeeded") {
      return res.status(409).json({
        success: false,
        code: "PAYMENT_NOT_COMPLETE",
        message: "Payment has not completed. Check your card details and try again."
      });
    }

    const result = await finalizeOrder({
      orderId: order._id,
      payment,
      paid: true,
      stripePaymentIntent: intent
    });
    if (result.refunded) {
      return res.status(409).json({
        success: false,
        code: "PAYMENT_REFUNDED",
        message: "Stock changed after payment. A refund has been issued; please place the order again."
      });
    }
    return res.json({
      success: true,
      order: await formatOrderResponse(result.order)
    });
  } catch (error) {
    return next(error);
  }
};

export const createCashOnDeliveryOrder = async (req, res, next) => {
  try {
    const customer = await getCustomer(req.user.id);
    const clientKey = validateClientIdempotencyKey(req.body?.idempotencyKey);
    const idempotencyKey = `cod-${customer._id}-${clientKey}`;
    let payment = await Payment.findOne({
      user: customer._id,
      provider: "cod",
      idempotencyKey
    });
    let order;
    let created = false;

    if (payment) {
      order = await Order.findById(payment.order);
      if (!order || order.status === "cancelled") {
        return res.status(409).json({
          success: false,
          message: "This checkout attempt can no longer be used"
        });
      }
      if (order.status === "confirmed") {
        return res.json({
          success: true,
          order: await formatOrderResponse(order)
        });
      }
    } else {
      const quote = await createCheckoutQuote({
        user: customer,
        input: req.body || {}
      });
      order = await createPendingOrder(
        quote,
        customer,
        getCustomerNote(req.body?.customerNote)
      );
      try {
        payment = await Payment.create({
          order: order._id,
          user: customer._id,
          provider: "cod",
          status: "pending",
          amount: quote.totalAmount,
          currency: quote.currency,
          idempotencyKey
        });
        created = true;
      } catch (error) {
        await Order.deleteOne({ _id: order._id });
        if (error.code !== 11000) throw error;
        payment = await Payment.findOne({
          user: customer._id,
          provider: "cod",
          idempotencyKey
        });
        if (!payment) throw error;
        order = await Order.findById(payment.order);
        if (!order) throw error;
      }
    }

    const result = await finalizeOrder({
      orderId: order._id,
      payment,
      paid: false
    });
    if (result.order.status !== "confirmed") {
      return res.status(409).json({
        success: false,
        message: "The order could not be confirmed. Your cart was not cleared."
      });
    }
    return res.status(created ? 201 : 200).json({
      success: true,
      order: await formatOrderResponse(result.order)
    });
  } catch (error) {
    return next(error);
  }
};

const getOrderRequestReason = (value) => {
  if (typeof value !== "string" || value.trim().length < 5 || value.trim().length > 500) {
    throw checkoutError(400, "Please provide a reason between 5 and 500 characters");
  }
  return value.trim();
};

const requestOrderChange = async ({ req, res, next, type }) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const field = type === "cancellation" ? "cancellationRequest" : "returnRequest";
    const order = await Order.findOne({
      _id: req.params.orderId,
      user: req.user.id
    });
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const allowedStatuses = type === "cancellation"
      ? ["confirmed", "processing"]
      : ["delivered"];
    if (!allowedStatuses.includes(order.status)) {
      return res.status(409).json({
        success: false,
        message: type === "cancellation"
          ? "Cancellation can only be requested before the order ships"
          : "A return can only be requested after delivery"
      });
    }

    if (type === "return") {
      const returnWindowDays = Number(process.env.RETURN_WINDOW_DAYS || 7);
      if (!Number.isInteger(returnWindowDays) || returnWindowDays < 1 || returnWindowDays > 90) {
        return res.status(500).json({
          success: false,
          message: "RETURN_WINDOW_DAYS must be a whole number between 1 and 90"
        });
      }
      const deliveredAt = order.deliveredAt || order.statusHistory
        .find((event) => event.status === "delivered")?.changedAt;
      if (
        !deliveredAt ||
        Date.now() > new Date(deliveredAt).getTime() + returnWindowDays * 24 * 60 * 60 * 1000
      ) {
        return res.status(409).json({
          success: false,
          message: `Return requests must be submitted within ${returnWindowDays} days of delivery`
        });
      }
    }

    const reason = getOrderRequestReason(req.body?.reason);
    const eligibleRequestStatuses = ["none", "rejected"];
    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        user: req.user.id,
        status: order.status,
        [`${field}.status`]: { $in: eligibleRequestStatuses.concat([null]) }
      },
      {
        $set: {
          [`${field}.status`]: "pending",
          [`${field}.reason`]: reason,
          [`${field}.requestedAt`]: new Date(),
          [`${field}.processingStartedAt`]: null,
          [`${field}.resolvedAt`]: null,
          [`${field}.resolvedBy`]: null,
          [`${field}.resolutionNote`]: ""
        },
        $push: {
          statusHistory: {
            status: order.status,
            note: `${type === "cancellation" ? "Cancellation" : "Return"} requested: ${reason}`,
            changedBy: req.user.id
          }
        }
      },
      { new: true, runValidators: true }
    );

    if (!updatedOrder) {
      return res.status(409).json({
        success: false,
        message: "A request is already open for this order or its status has changed"
      });
    }
    return res.status(201).json({
      success: true,
      order: await formatOrderResponse(updatedOrder)
    });
  } catch (error) {
    if (isCheckoutError(error)) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    return next(error);
  }
};

export const requestCustomerOrderCancellation = (req, res, next) =>
  requestOrderChange({ req, res, next, type: "cancellation" });

export const requestCustomerOrderReturn = (req, res, next) =>
  requestOrderChange({ req, res, next, type: "return" });

export const getCustomerOrder = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }
    const order = await Order.findOne({
      _id: req.params.orderId,
      user: req.user.id
    });
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found"
      });
    }
    return res.json({
      success: true,
      order: await formatOrderResponse(order)
    });
  } catch (error) {
    return next(error);
  }
};

export const getCustomerOrders = async (req, res, next) => {
  try {
    const rawPage = req.query.page === undefined ? "1" : req.query.page;
    const rawLimit = req.query.limit === undefined ? "10" : req.query.limit;
    if (
      typeof rawPage !== "string" ||
      typeof rawLimit !== "string" ||
      !/^\d+$/.test(rawPage) ||
      !/^\d+$/.test(rawLimit)
    ) {
      return res.status(400).json({
        success: false,
        message: "Page and page size must be whole numbers"
      });
    }

    const page = Number(rawPage);
    const limit = Number(rawLimit);
    if (page < 1 || page > 1000000 || limit < 1 || limit > 50) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive and page size must be between 1 and 50"
      });
    }

    const allowedStatuses = [
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
      "return_requested",
      "returned"
    ];
    const filter = { user: req.user.id };
    if (req.query.status !== undefined) {
      if (
        typeof req.query.status !== "string" ||
        !allowedStatuses.includes(req.query.status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Choose a valid order status"
        });
      }
      filter.status = req.query.status;
    }

    const [orders, total] = await Promise.all([
      Order.find(filter)
          .select([
            "orderNumber",
            "status",
            "paymentStatus",
            "trackingNumber",
            "totalAmount",
            "currency",
            "createdAt",
            "items.name",
            "items.quantity",
            "cancellationRequest.status",
            "cancellationRequest.reason",
            "cancellationRequest.requestedAt",
            "cancellationRequest.resolvedAt",
            "cancellationRequest.resolutionNote",
            "returnRequest.status",
            "returnRequest.reason",
            "returnRequest.requestedAt",
            "returnRequest.resolvedAt",
            "returnRequest.resolutionNote"
          ].join(" "))
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    const payments = orders.length
      ? await Payment.find({ order: { $in: orders.map((order) => order._id) } })
        .select("order provider createdAt")
        .sort({ createdAt: -1 })
        .lean()
      : [];
    const paymentByOrder = new Map();
    for (const payment of payments) {
      if (!paymentByOrder.has(payment.order.toString())) {
        paymentByOrder.set(payment.order.toString(), payment.provider);
      }
    }

    return res.json({
      success: true,
      orders: orders.map((order) => ({
        id: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        paymentMethod: paymentByOrder.get(order._id.toString()) || "",
        cancellationRequest: order.cancellationRequest || { status: "none" },
        returnRequest: order.returnRequest || { status: "none" },
        trackingNumber: order.trackingNumber,
        totalAmount: order.totalAmount,
        currency: order.currency,
        createdAt: order.createdAt,
        itemCount: order.items.reduce((totalItems, item) => totalItems + item.quantity, 0),
        items: order.items.map((item) => ({
          name: item.name,
          quantity: item.quantity
        }))
      })),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit)
    });
  } catch (error) {
    return next(error);
  }
};

export const handleStripeWebhook = async (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
  if (!webhookSecret || !stripeSecretKey || !stripeSecretKey.startsWith("sk_test_")) {
    return res.status(503).json({
      success: false,
      message: "Stripe test-mode webhook is not configured"
    });
  }

  let event;
  try {
    event = getStripeClient().webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      webhookSecret
    );
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error.message);
    return res.status(400).json({
      success: false,
      message: "Invalid Stripe webhook signature"
    });
  }

  try {
    if (event.type === "payment_intent.succeeded") {
      const intent = event.data.object;
      const payment = await Payment.findOne({
        provider: "stripe",
        providerPaymentId: intent.id
      });
      if (!payment) {
        return res.status(500).json({
          success: false,
          message: "Payment record is not ready; Stripe should retry this webhook"
        });
      }
      const order = await Order.findById(payment.order);
      if (
        !order ||
        intent.metadata.orderId !== order._id.toString() ||
        intent.metadata.userId !== payment.user.toString() ||
        intent.amount !== Math.round(payment.amount * 100) ||
        intent.currency.toUpperCase() !== payment.currency
      ) {
        return res.status(400).json({
          success: false,
          message: "Webhook order metadata is invalid"
        });
      }
      const result = await finalizeOrder({
        orderId: order._id,
        payment,
        paid: true,
        stripePaymentIntent: intent
      });
      if (result.refunded) return res.json({ received: true, refunded: true });
    } else if (event.type === "payment_intent.payment_failed") {
      const intent = event.data.object;
      await Payment.updateOne(
        { provider: "stripe", providerPaymentId: intent.id, status: "pending" },
        {
          $set: {
            failureCode: intent.last_payment_error?.code || "PAYMENT_FAILED",
            failureMessage: intent.last_payment_error?.message?.slice(0, 500) || "Payment failed"
          }
        }
      );
    } else if (event.type === "payment_intent.canceled") {
      const intent = event.data.object;
      const payment = await Payment.findOneAndUpdate(
        { provider: "stripe", providerPaymentId: intent.id, status: "pending" },
        { $set: { status: "cancelled" } },
        { new: true }
      );
      if (payment) {
        await Order.updateOne(
          { _id: payment.order, status: "pending" },
          {
            $set: { status: "cancelled", paymentStatus: "failed" },
            $push: {
              statusHistory: {
                status: "cancelled",
                note: "Stripe payment session was cancelled"
              }
            }
          }
        );
      }
    } else if (event.type === "refund.updated") {
      const refund = event.data.object;
      if (refund.payment_intent) {
        const payment = await Payment.findOne({
          provider: "stripe",
          providerPaymentId: refund.payment_intent
        });
        if (!payment) {
          return res.status(500).json({
            success: false,
            message: "Refund payment record is not ready; Stripe should retry this webhook"
          });
        }

        payment.refundId = refund.id;
        const refunds = await getStripeClient().refunds.list({
          payment_intent: refund.payment_intent,
          limit: 100
        });
        if (refunds.has_more) {
          return res.status(500).json({
            success: false,
            message: "Too many refunds exist for this payment; Stripe should retry this webhook"
          });
        }
        const refundedAmount = refunds.data
          .filter((item) => item.status === "succeeded")
          .reduce((sum, item) => sum + item.amount, 0);
        const paymentStatus = refundedAmount >= Math.round(payment.amount * 100)
          ? "refunded"
          : refundedAmount > 0
            ? "partially_refunded"
            : ["failed", "canceled"].includes(refund.status)
              ? "refund_failed"
              : "refund_pending";
        if (paymentStatus === "refunded") {
          payment.status = "refunded";
          payment.refundedAt = payment.refundedAt || new Date();
        } else if (paymentStatus === "partially_refunded") {
          payment.status = "partially_refunded";
        } else if (paymentStatus === "refund_failed") {
          payment.status = "failed";
        } else {
          payment.status = "processing";
        }
        await payment.save();
        await Order.updateOne(
          {
            _id: payment.order,
            paymentStatus: {
            $in: ["paid", "refund_pending", "refund_failed", "partially_refunded"]
            }
          },
          { $set: { paymentStatus } }
        );
      }
    }
    return res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing failed:", error.stack || error.message);
    return res.status(500).json({
      success: false,
      message: "Stripe webhook processing failed; Stripe should retry"
    });
  }
};
