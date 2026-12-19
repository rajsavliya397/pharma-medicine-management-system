import mongoose from "mongoose";

import Cart from "../models/Cart.js";
import Medicine from "../models/Medicine.js";
import {
  buildProductPipeline,
  getAvailableBatchMatch,
  getProductIdentityMatch,
  toPublicProduct
} from "../services/customerCatalog.js";

const getCart = (userId) => Cart.findOne({ user: userId });

const getAvailableProductForBatch = async (medicineId) => {
  if (!mongoose.isValidObjectId(medicineId)) return null;
  const medicine = await Medicine.findById(medicineId).lean();
  if (!medicine) return null;

  const [product] = await Medicine.aggregate([
    ...buildProductPipeline({
      ...getAvailableBatchMatch(),
      ...getProductIdentityMatch(medicine)
    }),
    { $limit: 1 }
  ]);
  return product || null;
};

const getProductBatchIds = async (medicine) => {
  const batches = await Medicine.find(getProductIdentityMatch(medicine))
    .select("_id")
    .lean();
  return batches.map((batch) => batch._id.toString());
};

const getUnavailableProduct = (medicine, medicineId) =>
  toPublicProduct({
    _id: medicineId,
    name: medicine?.name || "Medicine no longer available",
    genericName: medicine?.genericName || "",
    category: medicine?.category || "",
    manufacturer: medicine?.manufacturer || "",
    description: medicine?.description || "",
    imageUrl: medicine?.imageUrl || "",
    images: medicine?.images || [],
    sellingPrice: medicine?.sellingPrice || 0,
    availableQuantity: 0,
    prescriptionRequired: Boolean(medicine?.prescriptionRequired),
    averageRating: 0,
    reviewCount: 0
  });

const getCartResponse = async (cart) => {
  if (!cart) {
    return { items: [], itemCount: 0, subtotal: 0 };
  }

  const items = await Promise.all(
    cart.items.map(async (item) => {
      const medicineId = item.medicine.toString();
      const sourceMedicine = await Medicine.findById(medicineId).lean();
      const product = sourceMedicine
        ? await getAvailableProductForBatch(medicineId)
        : null;
      const medicine = product
        ? toPublicProduct(product)
        : getUnavailableProduct(sourceMedicine, medicineId);
      const isAvailable = Boolean(
        product && item.quantity <= product.availableQuantity
      );

      return {
        ...medicine,
        cartMedicineId: medicineId,
        quantity: item.quantity,
        maxQuantity: product?.availableQuantity || 0,
        isAvailable
      };
    })
  );
  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const subtotal = items.reduce(
    (total, item) =>
      total + (item.isAvailable ? item.sellingPrice * item.quantity : 0),
    0
  );

  return { items, itemCount, subtotal };
};

const respondWithCart = async (res, cart, status = 200) =>
  res.status(status).json({
    success: true,
    cart: await getCartResponse(cart)
  });

const ensureCart = async (userId) =>
  Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

const readQuantity = (value) =>
  Number.isInteger(value) && value >= 1 && value <= 999 ? value : null;

const getWishlistResponse = async (cart) => {
  if (!cart) return [];

  return Promise.all(
    cart.wishlist.map(async (savedMedicineId) => {
      const medicineId = savedMedicineId.toString();
      const sourceMedicine = await Medicine.findById(medicineId).lean();
      const product = sourceMedicine
        ? await getAvailableProductForBatch(medicineId)
        : null;
      return product
        ? toPublicProduct(product)
        : getUnavailableProduct(sourceMedicine, medicineId);
    })
  );
};

export const getCustomerCart = async (req, res, next) => {
  try {
    return await respondWithCart(res, await getCart(req.user.id));
  } catch (error) {
    return next(error);
  }
};

export const addCustomerCartItem = async (req, res, next) => {
  try {
    const medicineId = req.body?.medicineId;
    const quantity = req.body?.quantity === undefined ? 1 : readQuantity(req.body.quantity);
    if (!mongoose.isValidObjectId(medicineId) || !quantity) {
      return res.status(400).json({
        success: false,
        message: "A valid medicine and whole-number quantity are required"
      });
    }

    const product = await getAvailableProductForBatch(medicineId);
    if (!product) {
      return res.status(409).json({
        success: false,
        code: "PRODUCT_UNAVAILABLE",
        message: "This product is no longer available"
      });
    }
    const cart = await ensureCart(req.user.id);
    const productBatchIds = new Set(product.batchIds.map((id) => id.toString()));
    const existing = cart.items.find((item) =>
      productBatchIds.has(item.medicine.toString())
    );
    const nextQuantity = (existing?.quantity || 0) + quantity;
    if (nextQuantity > product.availableQuantity) {
      return res.status(409).json({
        success: false,
        code: "INSUFFICIENT_STOCK",
        availableQuantity: product.availableQuantity,
        message: `Only ${product.availableQuantity} item(s) are currently available`
      });
    }

    if (existing) existing.quantity = nextQuantity;
    else cart.items.push({ medicine: product._id, quantity });

    await cart.save();
    return respondWithCart(res, cart, existing ? 200 : 201);
  } catch (error) {
    return next(error);
  }
};

export const updateCustomerCartItem = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({
        success: false,
        message: "A valid medicine ID is required"
      });
    }
    const quantity = readQuantity(req.body?.quantity);
    if (!quantity) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number from 1 to 999"
      });
    }

    const product = await getAvailableProductForBatch(req.params.medicineId);
    if (!product) {
      return res.status(409).json({
        success: false,
        code: "PRODUCT_UNAVAILABLE",
        message: "This product is no longer available"
      });
    }
    if (quantity > product.availableQuantity) {
      return res.status(409).json({
        success: false,
        code: "INSUFFICIENT_STOCK",
        availableQuantity: product.availableQuantity,
        message: `Only ${product.availableQuantity} item(s) are currently available`
      });
    }

    const cart = await getCart(req.user.id);
    const productBatchIds = new Set(product.batchIds.map((id) => id.toString()));
    const item = cart?.items.find((entry) =>
      productBatchIds.has(entry.medicine.toString())
    );
    if (!cart || !item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found"
      });
    }

    item.quantity = quantity;
    await cart.save();
    return respondWithCart(res, cart);
  } catch (error) {
    return next(error);
  }
};

export const removeCustomerCartItem = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({
        success: false,
        message: "A valid medicine ID is required"
      });
    }
    const cart = await getCart(req.user.id);
    if (!cart) return respondWithCart(res, cart);

    const sourceMedicine = await Medicine.findById(req.params.medicineId).lean();
    const productBatchIds = sourceMedicine
      ? new Set(await getProductBatchIds(sourceMedicine))
      : new Set([req.params.medicineId]);
    cart.items = cart.items.filter(
      (item) => !productBatchIds.has(item.medicine.toString())
    );
    await cart.save();
    return respondWithCart(res, cart);
  } catch (error) {
    return next(error);
  }
};

export const getCustomerWishlist = async (req, res, next) => {
  try {
    const cart = await getCart(req.user.id);
    return res.json({
      success: true,
      wishlist: await getWishlistResponse(cart)
    });
  } catch (error) {
    return next(error);
  }
};

export const addCustomerWishlistItem = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({
        success: false,
        message: "A valid medicine ID is required"
      });
    }
    const product = await getAvailableProductForBatch(req.params.medicineId);
    if (!product) {
      return res.status(409).json({
        success: false,
        code: "PRODUCT_UNAVAILABLE",
        message: "This product is no longer available"
      });
    }
    const cart = await ensureCart(req.user.id);
    const productBatchIds = new Set(product.batchIds.map((id) => id.toString()));
    const alreadySaved = cart.wishlist.some((medicineId) =>
      productBatchIds.has(medicineId.toString())
    );
    if (!alreadySaved) cart.wishlist.push(product._id);
    await cart.save();
    return res.json({
      success: true,
      wishlist: await getWishlistResponse(cart)
    });
  } catch (error) {
    return next(error);
  }
};

export const removeCustomerWishlistItem = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({
        success: false,
        message: "A valid medicine ID is required"
      });
    }
    const cart = await getCart(req.user.id);
    if (!cart) {
      return res.json({ success: true, wishlist: [] });
    }
    const sourceMedicine = await Medicine.findById(req.params.medicineId).lean();
    const productBatchIds = sourceMedicine
      ? new Set(await getProductBatchIds(sourceMedicine))
      : new Set([req.params.medicineId]);
    cart.wishlist = cart.wishlist.filter(
      (medicineId) => !productBatchIds.has(medicineId.toString())
    );
    await cart.save();
    return res.json({
      success: true,
      wishlist: await getWishlistResponse(cart)
    });
  } catch (error) {
    return next(error);
  }
};
