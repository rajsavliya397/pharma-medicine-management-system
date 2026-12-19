import Category from "../models/Category.js";
import Review from "../models/Review.js";

export const getAvailableBatchMatch = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return {
    isActive: true,
    quantity: { $gt: 0 },
    expiryDate: { $gte: today }
  };
};

export const getProductIdentityMatch = (medicine) => {
  const normalize = (field) => ({
    $eq: [
      {
        $toLower: {
          $trim: { input: { $ifNull: [`$${field}`, ""] } }
        }
      },
      (medicine[field] || "").trim().toLowerCase()
    ]
  });

  return {
    $expr: {
      $and: [
        normalize("name"),
        normalize("genericName"),
        normalize("category"),
        normalize("manufacturer")
      ]
    }
  };
};

export const toPublicProduct = (product) => {
  const publicProduct = { ...product };
  delete publicProduct.batchIds;
  delete publicProduct.ratingSummary;

  return {
    ...publicProduct,
    imageUrl: product.imageUrl || "",
    images: (product.images || []).map((image) => ({
      url: image.url,
      alt: image.alt || ""
    })),
    hasProductPhoto: Boolean(
      product.imageUrl || product.images?.some((image) => image.url)
    ),
    inStock: product.availableQuantity > 0
  };
};

export const buildProductPipeline = (batchMatch) => [
  { $match: batchMatch },
  {
    $lookup: {
      from: Category.collection.collectionName,
      localField: "categoryRef",
      foreignField: "_id",
      as: "__category"
    }
  },
  {
    $match: {
      $or: [
        { categoryRef: null },
        { "__category.isActive": true }
      ]
    }
  },
  {
    $addFields: {
      __hasImage: {
        $cond: [
          {
            $or: [
              { $ne: [{ $ifNull: ["$imageUrl", ""] }, ""] },
              { $gt: [{ $size: { $ifNull: ["$images", []] } }, 0] }
            ]
          },
          1,
          0
        ]
      },
      __hasDescription: {
        $cond: [
          { $ne: [{ $ifNull: ["$description", ""] }, ""] },
          1,
          0
        ]
      }
    }
  },
  {
    $sort: {
      name: 1,
      category: 1,
      genericName: 1,
      manufacturer: 1,
      __hasImage: -1,
      __hasDescription: -1,
      sellingPrice: 1,
      _id: 1
    }
  },
  {
    $group: {
      _id: {
        name: {
          $toLower: {
            $trim: { input: { $ifNull: ["$name", ""] } }
          }
        },
        genericName: {
          $toLower: {
            $trim: { input: { $ifNull: ["$genericName", ""] } }
          }
        },
        category: {
          $toLower: {
            $trim: { input: { $ifNull: ["$category", ""] } }
          }
        },
        manufacturer: {
          $toLower: {
            $trim: { input: { $ifNull: ["$manufacturer", ""] } }
          }
        }
      },
      representativeId: { $first: "$_id" },
      batchIds: { $push: "$_id" },
      name: { $first: "$name" },
      genericName: { $first: "$genericName" },
      category: { $first: "$category" },
      categoryRef: { $first: "$categoryRef" },
      manufacturer: { $first: "$manufacturer" },
      description: { $first: "$description" },
      imageUrl: { $first: "$imageUrl" },
      images: { $push: { $ifNull: ["$images", []] } },
      sellingPrice: { $min: "$sellingPrice" },
      availableQuantity: { $sum: "$quantity" },
      prescriptionRequired: { $max: "$prescriptionRequired" }
    }
  },
  {
    $addFields: {
      images: {
        $reduce: {
          input: "$images",
          initialValue: [],
          in: { $concatArrays: ["$$value", "$$this"] }
        }
      }
    }
  },
  {
    $project: {
      _id: "$representativeId",
      batchIds: 1,
      name: 1,
      genericName: 1,
      category: 1,
      categoryRef: 1,
      manufacturer: 1,
      description: 1,
      imageUrl: 1,
      images: 1,
      sellingPrice: 1,
      availableQuantity: 1,
      prescriptionRequired: 1
    }
  },
  {
    $lookup: {
      from: Review.collection.collectionName,
      let: { batchIds: "$batchIds" },
      pipeline: [
        {
          $match: {
            status: "approved",
            $expr: { $in: ["$medicine", "$$batchIds"] }
          }
        },
        {
          $group: {
            _id: null,
            averageRating: { $avg: "$rating" },
            reviewCount: { $sum: 1 }
          }
        }
      ],
      as: "ratingSummary"
    }
  },
  {
    $addFields: {
      averageRating: {
        $ifNull: [{ $arrayElemAt: ["$ratingSummary.averageRating", 0] }, 0]
      },
      reviewCount: {
        $ifNull: [{ $arrayElemAt: ["$ratingSummary.reviewCount", 0] }, 0]
      }
    }
  }
];
