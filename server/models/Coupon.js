import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: /^[A-Z0-9_-]+$/,
      maxlength: 40
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500
    },
    discountType: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0.01
    },
    maximumDiscountAmount: {
      type: Number,
      min: 0,
      default: null
    },
    minimumOrderAmount: {
      type: Number,
      min: 0,
      default: 0
    },
    startsAt: {
      type: Date,
      default: Date.now
    },
    endsAt: {
      type: Date,
      default: null
    },
    maxRedemptions: {
      type: Number,
      min: 1,
      default: null
    },
    maxRedemptionsPerUser: {
      type: Number,
      min: 1,
      default: 1
    },
    redemptionCount: {
      type: Number,
      min: 0,
      default: 0
    },
    applicableCategories: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category"
      }],
      default: []
    },
    applicableMedicines: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Medicine"
      }],
      default: []
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

couponSchema.index({ code: 1 }, { unique: true });
couponSchema.index({ isActive: 1, startsAt: 1, endsAt: 1 });

couponSchema.pre("validate", function () {
  if (this.discountType === "percentage" && this.discountValue > 100) {
    this.invalidate("discountValue", "Percentage discounts cannot exceed 100");
  }

  if (this.endsAt && this.startsAt && this.endsAt <= this.startsAt) {
    this.invalidate("endsAt", "Coupon end date must be after its start date");
  }
});

const Coupon = mongoose.model("Coupon", couponSchema);

export default Coupon;
