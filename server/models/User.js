import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      enum: ["home", "work", "other"],
      default: "home"
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30
    },
    addressLine1: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    addressLine2: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    postalCode: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20
    },
    country: {
      type: String,
      required: true,
      trim: true,
      default: "India",
      maxlength: 100
    },
    isDefault: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true,
      select: false
    },

    phone: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30
    },

    addresses: {
      type: [addressSchema],
      default: []
    },

    emailVerified: {
      type: Boolean,
      default: true
    },

    emailVerificationTokenHash: {
      type: String,
      select: false
    },

    emailVerificationExpiresAt: {
      type: Date,
      select: false
    },

    passwordResetTokenHash: {
      type: String,
      select: false
    },

    passwordResetExpiresAt: {
      type: Date,
      select: false
    },

    tokenVersion: {
      type: Number,
      default: 0,
      min: 0
    },

    role: {
      type: String,
      enum: ["admin", "pharmacist", "staff", "customer"],
      default: "staff"
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

userSchema.index(
  { emailVerificationTokenHash: 1 },
  { unique: true, sparse: true }
);
userSchema.index(
  { passwordResetTokenHash: 1 },
  { unique: true, sparse: true }
);

userSchema.pre("validate", function () {
  const defaultAddresses = this.addresses.filter((address) => address.isDefault);
  if (defaultAddresses.length > 1) {
    this.invalidate("addresses", "Only one saved address can be the default");
  }
});

const User = mongoose.model("User", userSchema);

export default User;