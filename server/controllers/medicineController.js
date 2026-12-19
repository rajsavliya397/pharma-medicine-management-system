import mongoose from "mongoose";

import Category from "../models/Category.js";
import Medicine from "../models/Medicine.js";

const editableMedicineFields = [
  "name",
  "genericName",
  "category",
  "categoryRef",
  "manufacturer",
  "description",
  "imageUrl",
  "images",
  "batchNumber",
  "barcode",
  "purchasePrice",
  "sellingPrice",
  "quantity",
  "minimumStock",
  "expiryDate",
  "supplier",
  "location",
  "prescriptionRequired"
];

const applyCategoryReference = async (medicine, categoryRef) => {
  if (!categoryRef) {
    medicine.categoryRef = null;
    return;
  }
  if (!mongoose.isValidObjectId(categoryRef)) {
    const error = new Error("Choose a valid product category");
    error.statusCode = 400;
    throw error;
  }
  const category = await Category.findOne({ _id: categoryRef, isActive: true });
  if (!category) {
    const error = new Error("The selected category is no longer active");
    error.statusCode = 400;
    throw error;
  }
  medicine.categoryRef = category._id;
  medicine.category = category.name;
};

// GET ALL MEDICINES
export const getMedicines = async (req, res, next) => {
  try {
    const {
      search,
      category,
      stock,
      page = 1,
      limit = 20
    } = req.query;

    const filter = {
      isActive: true
    };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { genericName: { $regex: search, $options: "i" } },
        { batchNumber: { $regex: search, $options: "i" } }
      ];
    }

    if (category) {
      filter.category = category;
    }

    if (stock === "low") {
      filter.$expr = {
        $lte: ["$quantity", "$minimumStock"]
      };
    }

    const pageNumber = Math.max(1, Number(page));
    const pageLimit = Math.min(100, Math.max(1, Number(limit)));
    const skip = (pageNumber - 1) * pageLimit;

    const [medicines, total] = await Promise.all([
      Medicine.find(filter)
        .populate("supplier", "name companyName")
        .populate("categoryRef", "name slug isActive")
        .sort({ name: 1 })
        .skip(skip)
        .limit(pageLimit),

      Medicine.countDocuments(filter)
    ]);

    res.json({
      success: true,
      total,
      page: pageNumber,
      pages: Math.ceil(total / pageLimit),
      medicines
    });
  } catch (error) {
    next(error);
  }
};

// GET SINGLE MEDICINE
export const getMedicineById = async (req, res, next) => {
  try {
    const medicine = await Medicine.findById(req.params.id)
      .populate("supplier", "name companyName phone")
      .populate("categoryRef", "name slug isActive");

    if (!medicine || !medicine.isActive) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found"
      });
    }

    res.json({
      success: true,
      medicine
    });
  } catch (error) {
    next(error);
  }
};

// ADD MEDICINE
export const createMedicine = async (req, res, next) => {
  try {
    const body = req.body || {};
    const {
      name,
      category,
      batchNumber,
      purchasePrice,
      sellingPrice,
      quantity,
      expiryDate
    } = body;

    if (
      !name ||
      !category ||
      !batchNumber ||
      purchasePrice === undefined ||
      sellingPrice === undefined ||
      quantity === undefined ||
      !expiryDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required medicine fields"
      });
    }

    if (Number(sellingPrice) < Number(purchasePrice)) {
      return res.status(400).json({
        success: false,
        message: "Selling price should not be less than purchase price"
      });
    }

    const medicineData = Object.fromEntries(
      editableMedicineFields
        .filter((field) => field !== "categoryRef" && body[field] !== undefined)
        .map((field) => [field, body[field]])
    );
    const medicine = new Medicine(medicineData);
    if (body.categoryRef !== undefined) {
      await applyCategoryReference(medicine, body.categoryRef);
    }
    if (body.category && !body.categoryRef) medicine.category = body.category;
    await medicine.save();

    res.status(201).json({
      success: true,
      message: "Medicine added successfully",
      medicine
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A medicine batch with this name and batch number already exists"
      });
    }
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// UPDATE MEDICINE
export const updateMedicine = async (req, res, next) => {
  try {
    const body = req.body || {};
    const medicine = await Medicine.findById(req.params.id);

    if (!medicine || !medicine.isActive) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found"
      });
    }

    const originalCategory = medicine.category;
    editableMedicineFields
      .filter((field) => field !== "categoryRef")
      .forEach((field) => {
        if (body[field] !== undefined) {
          medicine[field] = body[field];
        }
      });
    if (body.categoryRef !== undefined) {
      await applyCategoryReference(medicine, body.categoryRef);
    } else if (body.category !== undefined && body.category !== originalCategory) {
      medicine.categoryRef = null;
    }

    await medicine.save();

    res.json({
      success: true,
      message: "Medicine updated successfully",
      medicine
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A medicine batch with this name and batch number already exists"
      });
    }
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// DELETE MEDICINE (Soft delete)
export const deleteMedicine = async (req, res, next) => {
  try {
    const medicine = await Medicine.findById(req.params.id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found"
      });
    }

    // Keep history rather than permanently deleting records
    medicine.isActive = false;

    await medicine.save();

    res.json({
      success: true,
      message: "Medicine deactivated successfully"
    });
  } catch (error) {
    next(error);
  }
};

// LOW STOCK
export const getLowStockMedicines = async (req, res, next) => {
  try {
    const medicines = await Medicine.find({
      isActive: true,
      $expr: {
        $lte: ["$quantity", "$minimumStock"]
      }
    }).sort({ quantity: 1 });

    res.json({
      success: true,
      count: medicines.length,
      medicines
    });
  } catch (error) {
    next(error);
  }
};

// EXPIRING SOON
export const getExpiringMedicines = async (req, res, next) => {
  try {
    const days = Math.min(
      365,
      Math.max(1, Number(req.query.days) || 90)
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiryLimit = new Date(today);
    expiryLimit.setDate(expiryLimit.getDate() + days);

    const medicines = await Medicine.find({
      isActive: true,
      quantity: { $gt: 0 },
      expiryDate: {
        $gte: today,
        $lte: expiryLimit
      }
    }).sort({ expiryDate: 1 });

    res.json({
      success: true,
      count: medicines.length,
      medicines
    });
  } catch (error) {
    next(error);
  }
};

// EXPIRED MEDICINES
export const getExpiredMedicines = async (req, res, next) => {
  try {
    const medicines = await Medicine.find({
      isActive: true,
      quantity: { $gt: 0 },
      expiryDate: { $lt: new Date() }
    }).sort({ expiryDate: 1 });

    res.json({
      success: true,
      count: medicines.length,
      medicines
    });
  } catch (error) {
    next(error);
  }
};