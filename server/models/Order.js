import mongoose from "mongoose";

const addressSnapshotSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    addressLine1: { type: String, required: true, trim: true, maxlength: 200 },
    addressLine2: { type: String, trim: true, default: "", maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    country: {
      type: String,
      required: true,
      trim: true,
      default: "India",
      maxlength: 100
    }
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Medicine",
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    genericName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "Order quantity must be a whole number"
      }
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0
    }
  },
  { _id: false }
);

const cartItemSnapshotSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Medicine",
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    }
  },
  { _id: false }
);

const statusEventSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "return_requested",
        "returned"
      ],
      required: true
    },
    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    changedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const orderRequestSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["none", "pending", "processing", "approved", "rejected"],
      default: "none"
    },
    reason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500
    },
    requestedAt: Date,
    processingStartedAt: Date,
    resolvedAt: Date,
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    resolutionNote: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500
    }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 40
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: "An order must contain at least one item"
      }
    },
    cartItemsSnapshot: {
      type: [cartItemSnapshotSchema],
      default: []
    },
    shippingAddress: {
      type: addressSnapshotSchema,
      required: true
    },
    shippingMethod: {
      type: String,
      enum: ["standard", "express", "pickup"],
      default: "standard"
    },
    trackingNumber: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100
    },
    deliveredAt: Date,
    coupon: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Coupon",
      default: null
    },
    couponCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
      maxlength: 40
    },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    shippingAmount: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: {
      type: String,
      uppercase: true,
      default: "INR",
      match: /^[A-Z]{3}$/
    },
    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "return_requested",
        "returned"
      ],
      default: "pending"
    },
    paymentStatus: {
      type: String,
      enum: [
        "pending",
        "authorized",
        "paid",
        "failed",
        "refunded",
        "partially_refunded",
        "cancelled",
        "refund_pending",
        "refund_failed"
      ],
      default: "pending"
    },
    cancellationRequest: {
      type: orderRequestSchema,
      default: () => ({ status: "none" })
    },
    returnRequest: {
      type: orderRequestSchema,
      default: () => ({ status: "none" })
    },
    statusHistory: {
      type: [statusEventSchema],
      default: []
    },
    customerNote: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000
    }
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });

const Order = mongoose.model("Order", orderSchema);

export default Order;
