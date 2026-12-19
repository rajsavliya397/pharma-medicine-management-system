import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    provider: {
      type: String,
      enum: ["stripe", "razorpay", "paypal", "cod"],
      required: true
    },
    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "authorized",
        "paid",
        "failed",
        "cancelled",
        "refunded",
        "partially_refunded"
      ],
      default: "pending"
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      uppercase: true,
      default: "INR",
      match: /^[A-Z]{3}$/
    },
    providerPaymentId: {
      type: String,
      trim: true,
      default: undefined,
      maxlength: 200
    },
    providerOrderId: {
      type: String,
      trim: true,
      default: undefined,
      maxlength: 200
    },
    refundId: {
      type: String,
      trim: true,
      default: undefined,
      maxlength: 200
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined,
      maxlength: 200
    },
    failureCode: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100
    },
    failureMessage: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500
    },
    paidAt: Date,
    refundedAt: Date
  },
  { timestamps: true }
);

paymentSchema.index({ order: 1, createdAt: -1 });
paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index(
  { providerPaymentId: 1 },
  { unique: true, sparse: true }
);
paymentSchema.index(
  { providerOrderId: 1 },
  { unique: true, sparse: true }
);
paymentSchema.index(
  { idempotencyKey: 1 },
  { unique: true, sparse: true }
);

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
