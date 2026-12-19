import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import Sale from "../models/Sale.js";
import User from "../models/User.js";

export const getDashboard = async (req, res, next) => {
  try {
    const now = new Date();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const expiryLimit = new Date(today);
    expiryLimit.setDate(expiryLimit.getDate() + 90);

    const [
      totalMedicines,
      totalStock,
      lowStock,
      expired,
      expiringSoon,
      todaySales,
      recentSales,
      orderTotals,
      totalOrders,
      pendingOrders,
      activeCustomers,
      recentOrders
    ] = await Promise.all([
      Medicine.countDocuments({
        isActive: true
      }),

      Medicine.aggregate([
        {
          $match: {
            isActive: true
          }
        },
        {
          $group: {
            _id: null,
            quantity: { $sum: "$quantity" },
            inventoryValue: {
              $sum: {
                $multiply: [
                  "$quantity",
                  "$purchasePrice"
                ]
              }
            }
          }
        }
      ]),

      Medicine.countDocuments({
        isActive: true,
        $expr: {
          $lte: ["$quantity", "$minimumStock"]
        }
      }),

      Medicine.countDocuments({
        isActive: true,
        quantity: { $gt: 0 },
        expiryDate: { $lt: now }
      }),

      Medicine.countDocuments({
        isActive: true,
        quantity: { $gt: 0 },
        expiryDate: {
          $gte: today,
          $lte: expiryLimit
        }
      }),

      Sale.aggregate([
        {
          $match: {
            createdAt: {
              $gte: today,
              $lt: tomorrow
            },
            paymentStatus: "paid"
          }
        },
        {
          $group: {
            _id: null,
            totalSales: { $sum: 1 },
            revenue: { $sum: "$totalAmount" }
          }
        }
      ]),

      Sale.find()
        .populate("soldBy", "name")
        .sort({ createdAt: -1 })
        .limit(5),

      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: today, $lt: tomorrow },
            paymentStatus: "paid"
          }
        },
        {
          $group: {
            _id: null,
            orders: { $sum: 1 },
            revenue: { $sum: "$totalAmount" }
          }
        }
      ]),

      Order.countDocuments(),
      Order.countDocuments({ status: { $in: ["confirmed", "processing", "return_requested"] } }),
      User.countDocuments({ role: "customer", isActive: true }),

      Order.find()
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .limit(5)
    ]);

    res.json({
      success: true,
      dashboard: {
        totalMedicines,
        totalStock: totalStock[0]?.quantity || 0,
        inventoryValue: totalStock[0]?.inventoryValue || 0,
        lowStock,
        expired,
        expiringSoon,
        todaySales: todaySales[0]?.totalSales || 0,
        todayRevenue: todaySales[0]?.revenue || 0,
        recentSales,
        totalOrders,
        pendingOrders,
        activeCustomers,
        todayOrderCount: orderTotals[0]?.orders || 0,
        todayOrderRevenue: orderTotals[0]?.revenue || 0,
        recentOrders
      }
    });
  } catch (error) {
    next(error);
  }
};