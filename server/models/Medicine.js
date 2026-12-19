import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    genericName: {
      type: String,
      trim: true,
      default: ""
    },

    category: {
      type: String,
      required: true
    },

    categoryRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null
    },

    manufacturer: {
      type: String,
      default: ""
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 5000
    },

    imageUrl: {
      type: String,
      default: "",
      trim: true
    },

    images: {
      type: [
        new mongoose.Schema(
          {
            url: {
              type: String,
              required: true,
              trim: true,
              maxlength: 2048
            },
            alt: {
              type: String,
              trim: true,
              default: "",
              maxlength: 200
            },
            sortOrder: {
              type: Number,
              min: 0,
              default: 0
            }
          },
          { _id: false }
        )
      ],
      default: [],
      validate: {
        validator: (images) => images.length <= 12,
        message: "A medicine can have at most 12 product images"
      }
    },

    batchNumber: {
      type: String,
      required: true
    },

    barcode: {
      type: String,
      default: ""
    },

    purchasePrice: {
      type: Number,
      required: true,
      min: 0
    },

    sellingPrice: {
      type: Number,
      required: true,
      min: 0
    },

    quantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },

    restockOperations: {
      type: [
        new mongoose.Schema(
          {
            order: {
              type: mongoose.Schema.Types.ObjectId,
              required: true
            },
            quantity: {
              type: Number,
              required: true,
              min: 1
            }
          },
          { _id: false }
        )
      ],
      default: [],
      select: false
    },

    minimumStock: {
      type: Number,
      default: 10,
      min: 0
    },

    expiryDate: {
      type: Date,
      required: true
    },

    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier"
    },

    location: {
      type: String,
      default: ""
    },

    prescriptionRequired: {
      type: Boolean,
      default: false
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

// Search index
medicineSchema.index({
  name: "text",
  genericName: "text",
  batchNumber: "text"
});
medicineSchema.index({ categoryRef: 1, isActive: 1 });

// Prevent duplicate medicine batch records
medicineSchema.index(
  { name: 1, batchNumber: 1 },
  { unique: true }
);

const Medicine = mongoose.model("Medicine", medicineSchema);

export default Medicine;