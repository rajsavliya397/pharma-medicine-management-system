import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Medicine",
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 999,
      validate: {
        validator: Number.isInteger,
        message: "Cart quantity must be a whole number"
      }
    }
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },
    items: {
      type: [cartItemSchema],
      default: [],
      validate: {
        validator: (items) => items.length <= 50,
        message: "A cart cannot contain more than 50 different items"
      }
    },
    wishlist: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Medicine"
        }
      ],
      default: [],
      validate: {
        validator: (medicineIds) => medicineIds.length <= 200,
        message: "A wishlist cannot contain more than 200 products"
      }
    }
  },
  { timestamps: true }
);

cartSchema.index({ "items.medicine": 1 });
cartSchema.index({ wishlist: 1 });

cartSchema.pre("validate", function () {
  const medicineIds = this.items
    .map((item) => item.medicine?.toString())
    .filter(Boolean);
  if (new Set(medicineIds).size !== medicineIds.length) {
    this.invalidate("items", "A medicine can only appear once in the cart");
  }
  const wishlistIds = this.wishlist.map((medicine) => medicine.toString());
  if (new Set(wishlistIds).size !== wishlistIds.length) {
    this.invalidate("wishlist", "A medicine can only appear once in the wishlist");
  }
});

const Cart = mongoose.model("Cart", cartSchema);

export default Cart;
