import Sale from "../models/Sale.js";
import Medicine from "../models/Medicine.js";

// GET SALES HISTORY
export const getSales = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search
    } = req.query;

    const pageNumber = Math.max(1, Number(page));
    const pageLimit = Math.min(100, Math.max(1, Number(limit)));

    const filter = {};

    if (search) {
      filter.invoiceNumber = {
        $regex: search,
        $options: "i"
      };
    }

    const [sales, total] = await Promise.all([
      Sale.find(filter)
        .populate("soldBy", "name")
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * pageLimit)
        .limit(pageLimit),

      Sale.countDocuments(filter)
    ]);

    res.json({
      success: true,
      total,
      page: pageNumber,
      pages: Math.ceil(total / pageLimit),
      sales
    });
  } catch (error) {
    next(error);
  }
};

// GET SINGLE SALE
export const getSaleById = async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate("soldBy", "name email");

    if (!sale) {
      return res.status(404).json({
        success: false,
        message: "Sale not found"
      });
    }

    res.json({
      success: true,
      sale
    });
  } catch (error) {
    next(error);
  }
};

// CREATE SALE
export const createSale = async (req, res, next) => {
  const updatedStock = [];

  try {
    const {
      customerName,
      customerPhone,
      items,
      discount = 0,
      paymentMethod = "cash",
      notes = ""
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please add at least one medicine"
      });
    }

    const discountAmount = Number(discount);

    if (!Number.isFinite(discountAmount) || discountAmount < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount amount"
      });
    }

    // Aggregate duplicate medicine entries
    const groupedItems = new Map();

    for (const item of items) {
      const id = String(item.medicineId || "");
      const quantity = Number(item.quantity);

      if (!id || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid medicine or quantity"
        });
      }

      groupedItems.set(
        id,
        (groupedItems.get(id) || 0) + quantity
      );
    }

    const saleItems = [];
    let subtotal = 0;

    // Validate and deduct stock
    for (const [medicineId, quantity] of groupedItems) {
      const medicine = await Medicine.findOne({
        _id: medicineId,
        isActive: true,
        expiryDate: { $gt: new Date() },
        quantity: { $gte: quantity }
      });

      if (!medicine) {
        throw new Error(
          `Medicine unavailable, expired or insufficient stock: ${medicineId}`
        );
      }

      // Atomic stock deduction
      const updatedMedicine = await Medicine.findOneAndUpdate(
        {
          _id: medicineId,
          isActive: true,
          expiryDate: { $gt: new Date() },
          quantity: { $gte: quantity }
        },
        {
          $inc: { quantity: -quantity }
        },
        {
          new: true
        }
      );

      if (!updatedMedicine) {
        throw new Error(
          `Stock changed or insufficient for ${medicine.name}`
        );
      }

      updatedStock.push({
        medicineId,
        quantity
      });

      const itemSubtotal = medicine.sellingPrice * quantity;

      subtotal += itemSubtotal;

      saleItems.push({
        medicine: medicine._id,
        medicineName: medicine.name,
        batchNumber: medicine.batchNumber,
        quantity,
        unitPrice: medicine.sellingPrice,
        purchasePrice: medicine.purchasePrice,
        subtotal: itemSubtotal
      });
    }

    if (discountAmount > subtotal) {
      throw new Error("Discount cannot exceed subtotal");
    }

    const totalAmount = subtotal - discountAmount;

    const invoiceNumber =
      "INV-" +
      Date.now() +
      "-" +
      Math.floor(1000 + Math.random() * 9000);

    const sale = await Sale.create({
      invoiceNumber,
      customerName: customerName || "Walk-in Customer",
      customerPhone: customerPhone || "",
      items: saleItems,
      subtotal,
      discount: discountAmount,
      tax: 0,
      totalAmount,
      paymentMethod,
      paymentStatus: "paid",
      soldBy: req.user.id,
      notes
    });

    res.status(201).json({
      success: true,
      message: "Sale completed successfully",
      sale
    });
  } catch (error) {
    // Restore stock if sale creation fails
    for (const item of updatedStock) {
      await Medicine.updateOne(
        { _id: item.medicineId },
        { $inc: { quantity: item.quantity } }
      );
    }

    if (
      error.message.startsWith("Medicine unavailable") ||
      error.message.startsWith("Stock changed") ||
      error.message.startsWith("Discount")
    ) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
};