import Supplier from "../models/Supplier.js";

// GET SUPPLIERS
export const getSuppliers = async (req, res, next) => {
  try {
    const suppliers = await Supplier.find({
      isActive: true
    }).sort({ name: 1 });

    res.json({
      success: true,
      count: suppliers.length,
      suppliers
    });
  } catch (error) {
    next(error);
  }
};

// GET SINGLE SUPPLIER
export const getSupplierById = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);

    if (!supplier || !supplier.isActive) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found"
      });
    }

    res.json({
      success: true,
      supplier
    });
  } catch (error) {
    next(error);
  }
};

// CREATE SUPPLIER
export const createSupplier = async (req, res, next) => {
  try {
    const {
      name,
      phone
    } = req.body;

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: "Supplier name and phone are required"
      });
    }

    const supplier = await Supplier.create(req.body);

    res.status(201).json({
      success: true,
      message: "Supplier added successfully",
      supplier
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE SUPPLIER
export const updateSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);

    if (!supplier || !supplier.isActive) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found"
      });
    }

    const allowedFields = [
      "name",
      "companyName",
      "phone",
      "email",
      "address",
      "gstNumber"
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        supplier[field] = req.body[field];
      }
    });

    await supplier.save();

    res.json({
      success: true,
      message: "Supplier updated successfully",
      supplier
    });
  } catch (error) {
    next(error);
  }
};

// DELETE SUPPLIER
export const deleteSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: "Supplier not found"
      });
    }

    supplier.isActive = false;
    await supplier.save();

    res.json({
      success: true,
      message: "Supplier deactivated successfully"
    });
  } catch (error) {
    next(error);
  }
};