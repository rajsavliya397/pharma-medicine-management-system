import mongoose from "mongoose";

const saleSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true
    },

    customerName: {
      type: String,
      default: "Walk-in Customer"
    },

    customerPhone: {
      type: String,
      default: ""
    },

    items: [
      {
        medicine: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Medicine",
          required: true
        },

        medicineName: {
          type: String,
          required: true
        },

        batchNumber: {
          type: String,
          required: true
        },

        quantity: {
          type: Number,
          required: true,
          min: 1
        },

        unitPrice: {
          type: Number,
          required: true
        },

        purchasePrice: {
          type: Number,
          default: 0
        },

        subtotal: {
          type: Number,
          required: true
        }
      }
    ],

    subtotal: {
      type: Number,
      required: true
    },

    discount: {
      type: Number,
      default: 0
    },

    tax: {
      type: Number,
      default: 0
    },

    totalAmount: {
      type: Number,
      required: true
    },

    paymentMethod: {
      type: String,
      enum: ["cash", "upi", "card", "other"],
      default: "cash"
    },

    paymentStatus: {
      type: String,
      enum: ["paid", "pending", "cancelled"],
      default: "paid"
    },

    soldBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    notes: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

saleSchema.index({ createdAt: -1 });

const Sale = mongoose.model("Sale", saleSchema);

export default Sale;