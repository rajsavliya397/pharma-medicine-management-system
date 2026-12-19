import mongoose from "mongoose";

import Medicine from "../models/Medicine.js";
import Review from "../models/Review.js";
import {
  buildProductPipeline,
  getAvailableBatchMatch,
  getProductIdentityMatch,
  toPublicProduct
} from "../services/customerCatalog.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const badRequest = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const readNumber = (value, { name, min, max, integer = false }) => {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim() === "") {
    throw badRequest(`${name} must be a valid number`);
  }
  const parsed = Number(value);
  if (
    !Number.isFinite(parsed) ||
    parsed < min ||
    parsed > max ||
    (integer && !Number.isInteger(parsed))
  ) {
    throw badRequest(`${name} must be between ${min} and ${max}`);
  }
  return parsed;
};

const readText = (value, { name, maxLength }) => {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > maxLength) {
    throw badRequest(`${name} must be ${maxLength} characters or fewer`);
  }
  return value.trim();
};

const addRatingFilter = (productMatch, minRating) => {
  if (minRating !== undefined && minRating > 0) {
    productMatch.averageRating = { $gte: minRating };
  }
};

export const getCustomerMedicines = async (req, res, next) => {
  try {
    const search = readText(req.query.search, {
      name: "Search",
      maxLength: 100
    });
    const category = readText(req.query.category, {
      name: "Category",
      maxLength: 80
    });
    const brand = readText(req.query.brand, {
      name: "Brand",
      maxLength: 100
    });
    const minPrice = readNumber(req.query.minPrice, {
      name: "Minimum price",
      min: 0,
      max: 10000000
    });
    const maxPrice = readNumber(req.query.maxPrice, {
      name: "Maximum price",
      min: 0,
      max: 10000000
    });
    const minRating = readNumber(req.query.minRating, {
      name: "Minimum rating",
      min: 0,
      max: 5
    });
    const page = readNumber(req.query.page, {
      name: "Page",
      min: 1,
      max: 1000000,
      integer: true
    }) || 1;
    const limit = readNumber(req.query.limit, {
      name: "Page size",
      min: 1,
      max: 48,
      integer: true
    }) || 12;
    const sort = readText(req.query.sort, {
      name: "Sort order",
      maxLength: 20
    }) || "name-asc";

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      return res.status(400).json({
        success: false,
        message: "Minimum price cannot be greater than maximum price"
      });
    }

    const sortOrders = {
      "name-asc": { name: 1, _id: 1 },
      "name-desc": { name: -1, _id: 1 },
      "price-asc": { sellingPrice: 1, name: 1 },
      "price-desc": { sellingPrice: -1, name: 1 },
      "rating-desc": { averageRating: -1, reviewCount: -1, name: 1 }
    };
    if (!sortOrders[sort]) {
      return res.status(400).json({
        success: false,
        message: "Sort order is not supported"
      });
    }

    const batchMatch = getAvailableBatchMatch();
    if (search) {
      const expression = new RegExp(escapeRegex(search), "i");
      batchMatch.$or = [
        { name: expression },
        { genericName: expression },
        { manufacturer: expression },
        { category: expression },
        { description: expression }
      ];
    }

    const productMatch = {};
    if (category) {
      productMatch.category = new RegExp(`^${escapeRegex(category)}$`, "i");
    }
    if (brand) {
      productMatch.manufacturer = new RegExp(`^${escapeRegex(brand)}$`, "i");
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      productMatch.sellingPrice = {};
      if (minPrice !== undefined) productMatch.sellingPrice.$gte = minPrice;
      if (maxPrice !== undefined) productMatch.sellingPrice.$lte = maxPrice;
    }
    addRatingFilter(productMatch, minRating);

    const filteredProducts = Object.keys(productMatch).length
      ? [{ $match: productMatch }]
      : [];
    const [result = {}] = await Medicine.aggregate([
      ...buildProductPipeline(batchMatch),
      {
        $facet: {
          products: [
            ...filteredProducts,
            { $sort: sortOrders[sort] },
            { $skip: (page - 1) * limit },
            { $limit: limit }
          ],
          count: [...filteredProducts, { $count: "total" }],
          filters: [
            {
              $group: {
                _id: null,
                categories: { $addToSet: "$category" },
                brands: { $addToSet: "$manufacturer" },
                minPrice: { $min: "$sellingPrice" },
                maxPrice: { $max: "$sellingPrice" }
              }
            }
          ]
        }
      }
    ]);

    const total = result.count?.[0]?.total || 0;
    const availableFilters = result.filters?.[0] || {};
    return res.json({
      success: true,
      medicines: (result.products || []).map(toPublicProduct),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      filters: {
        categories: [...new Set(availableFilters.categories || [])]
          .filter(Boolean)
          .sort((left, right) => left.localeCompare(right)),
        brands: [...new Set(availableFilters.brands || [])]
          .filter(Boolean)
          .sort((left, right) => left.localeCompare(right)),
        minPrice: availableFilters.minPrice ?? 0,
        maxPrice: availableFilters.maxPrice ?? 0
      }
    });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
    return next(error);
  }
};

export const getCustomerProductById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }
    const medicine = await Medicine.findById(req.params.id).lean();
    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }

    const [product] = await Medicine.aggregate([
      ...buildProductPipeline({
        ...getAvailableBatchMatch(),
        ...getProductIdentityMatch(medicine)
      }),
      { $limit: 1 }
    ]);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "This product is no longer available"
      });
    }

    const relatedProducts = await Medicine.aggregate([
      ...buildProductPipeline({
        ...getAvailableBatchMatch(),
        category: new RegExp(`^${escapeRegex(product.category)}$`, "i")
      }),
      { $match: { _id: { $ne: product._id } } },
      { $sort: { averageRating: -1, reviewCount: -1, name: 1 } },
      { $limit: 4 }
    ]);
    const reviews = await Review.find({
      medicine: { $in: product.batchIds },
      status: "approved"
    })
      .select("rating title comment verifiedPurchase createdAt user")
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    return res.json({
      success: true,
      product: toPublicProduct(product),
      reviews,
      relatedProducts: relatedProducts.map(toPublicProduct)
    });
  } catch (error) {
    return next(error);
  }
};
