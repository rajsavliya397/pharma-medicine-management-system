import mongoose from "mongoose";

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    companyName: {
      type: String,
      default: ""
    },

    phone: {
      type: String,
      required: true
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: ""
    },

    address: {
      type: String,
      default: ""
    },

    gstNumber: {
      type: String,
      default: ""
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

const Supplier = mongoose.model("Supplier", supplierSchema);

export default Supplier;