import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  FiArrowUpRight,
  FiPackage,
  FiDollarSign,
  FiShoppingBag,
  FiAlertTriangle,
  FiClock,
  FiTrendingUp,
  FiClipboard,
  FiUsers
} from "react-icons/fi";

import api from "../services/api";
import StatCard from "../components/StatCard";

import {
  formatCurrency,
  formatDate
} from "../utils/helpers";

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [lowStockMedicines, setLowStockMedicines] = useState([]);
  const [expiringMedicines, setExpiringMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadDashboard = async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        setError("");

        const [
          dashboardResponse,
          lowStockResponse,
          expiringResponse
        ] = await Promise.all([
          api.get("/dashboard"),
          api.get("/medicines/low-stock"),
          api.get("/medicines/expiring?days=90")
        ]);

        if (!active) return;
        setData(dashboardResponse.data.dashboard);

        setLowStockMedicines(
          lowStockResponse.data.medicines.slice(0, 5)
        );

        setExpiringMedicines(
          expiringResponse.data.medicines.slice(0, 5)
        );
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message ||
          "Unable to load dashboard"
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    const refreshOnVisibility = () => {
      if (document.visibilityState === "visible") {
        loadDashboard({ silent: true });
      }
    };

    loadDashboard();
    const intervalId = window.setInterval(() => {
      loadDashboard({ silent: true });
    }, 30000);
    window.addEventListener("focus", refreshOnVisibility);
    document.addEventListener("visibilitychange", refreshOnVisibility);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshOnVisibility);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
    };
  }, []);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner-border text-success"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger">
        {error}
      </div>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Dashboard</h3>
          <p>Overview of your pharmacy business</p>
        </div>

        <span className="text-muted">
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "2-digit",
            month: "long",
            year: "numeric"
          })}
        </span>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <Link
          to="/admin/medicines"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-pharma-600 px-4 py-2 text-sm font-semibold text-white no-underline shadow-sm transition hover:bg-pharma-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pharma-600"
        >
          <FiPackage aria-hidden="true" />
          Manage inventory
          <FiArrowUpRight aria-hidden="true" />
        </Link>
        <Link
          to="/admin/orders"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 no-underline shadow-sm transition hover:border-pharma-100 hover:bg-pharma-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pharma-600"
        >
          <FiClipboard aria-hidden="true" />
          Review online orders
          <FiArrowUpRight aria-hidden="true" />
        </Link>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div>
          <StatCard
            title="Total Medicines"
            value={data.totalMedicines}
            icon={<FiPackage />}
            color="#0f766e"
            subtitle="Active medicine records"
            to="/admin/medicines"
          />
        </div>

        <div>
          <StatCard
            title="Total Stock Units"
            value={data.totalStock}
            icon={<FiShoppingBag />}
            color="#2563eb"
            subtitle="Available inventory units"
            to="/admin/medicines"
          />
        </div>

        <div>
          <StatCard
            title="Inventory Value"
            value={formatCurrency(data.inventoryValue)}
            icon={<FiDollarSign />}
            color="#7c3aed"
            subtitle="Purchase-cost estimate"
            to="/admin/medicines"
          />
        </div>

        <div>
          <StatCard
            title="Today's Revenue"
            value={formatCurrency(data.todayRevenue)}
            icon={<FiTrendingUp />}
            color="#059669"
            subtitle="Paid sales today"
            to="/admin/sales"
          />
        </div>

        <div>
          <StatCard
            title="Online Orders"
            value={data.totalOrders}
            icon={<FiClipboard />}
            color="#0f766e"
            subtitle={`${data.pendingOrders} need fulfillment`}
            to="/admin/orders"
          />
        </div>

        <div>
          <StatCard
            title="Active Customers"
            value={data.activeCustomers}
            icon={<FiUsers />}
            color="#2563eb"
            subtitle="Enabled customer accounts"
            to="/admin/users"
          />
        </div>

        <div>
          <StatCard
            title="Online Revenue Today"
            value={formatCurrency(data.todayOrderRevenue)}
            icon={<FiTrendingUp />}
            color="#059669"
            subtitle={`${data.todayOrderCount} paid orders`}
            to="/admin/orders"
          />
        </div>

        <div>
          <StatCard
            title="Low Stock"
            value={data.lowStock}
            icon={<FiAlertTriangle />}
            color="#d97706"
            subtitle="Requires restocking"
            to="/admin/medicines"
          />
        </div>

        <div>
          <StatCard
            title="Expiring Soon"
            value={data.expiringSoon}
            icon={<FiClock />}
            color="#dc2626"
            subtitle="Within 90 days"
            to="/admin/medicines"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <div className="xl:col-span-12">
          <div className="content-card">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="fw-bold m-0">Recent online orders</h5>
              <Link className="small fw-semibold text-decoration-none" to="/admin/orders">View all orders <FiArrowUpRight /></Link>
            </div>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Amount</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders?.length > 0 ? data.recentOrders.map((order) => (
                    <tr
                      key={order._id}
                      className="dashboard-clickable-row"
                      onClick={() => window.location.assign("/admin/orders")}
                      role="link"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          window.location.assign("/admin/orders");
                        }
                      }}
                    >
                      <td>{order.orderNumber}</td>
                      <td>{order.user?.name || "Customer"}</td>
                      <td className="text-capitalize">{order.status.replace(/_/g, " ")}</td>
                      <td className="fw-semibold">{formatCurrency(order.totalAmount)}</td>
                      <td>{formatDate(order.createdAt)}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan="5" className="text-center py-4">No online orders yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Recent Sales */}
        <div className="xl:col-span-7">
          <div className="content-card">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="fw-bold m-0">Recent Sales</h5>
              <Link className="small fw-semibold text-decoration-none" to="/admin/sales">View all sales <FiArrowUpRight /></Link>
            </div>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {data.recentSales?.length > 0 ? (
                    data.recentSales.map((sale) => (
                      <tr key={sale._id}>
                        <td>{sale.invoiceNumber}</td>
                        <td>{sale.customerName}</td>
                        <td className="fw-semibold">
                          {formatCurrency(sale.totalAmount)}
                        </td>
                        <td>{formatDate(sale.createdAt)}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="text-center py-4">
                        No sales yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Low stock */}
        <div className="xl:col-span-5">
          <div className="content-card">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="fw-bold m-0">Low Stock Alerts</h5>
              <Link className="small fw-semibold text-decoration-none" to="/admin/medicines">Manage stock <FiArrowUpRight /></Link>
            </div>

            {lowStockMedicines.length > 0 ? (
              lowStockMedicines.map((medicine) => (
                <Link
                  key={medicine._id}
                  className="alert-row"
                  to="/admin/medicines"
                  style={{ textDecoration: "none", cursor: "pointer" }}
                >
                  <div>
                    <strong>{medicine.name}</strong>
                    <small>
                      Batch: {medicine.batchNumber}
                    </small>
                  </div>

                  <span className="status-badge status-low">
                    {medicine.quantity} left
                  </span>
                </Link>
              ))
            ) : (
              <p className="text-muted">
                All medicines have sufficient stock.
              </p>
            )}
          </div>
        </div>

        {/* Expiry */}
        <div className="xl:col-span-12">
          <div className="content-card">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h5 className="fw-bold m-0">Medicines Expiring Soon</h5>
              <Link className="small fw-semibold text-decoration-none" to="/admin/medicines">View inventory <FiArrowUpRight /></Link>
            </div>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Medicine</th>
                    <th>Batch</th>
                    <th>Quantity</th>
                    <th>Expiry</th>
                  </tr>
                </thead>

                <tbody>
                  {expiringMedicines.length > 0 ? (
                    expiringMedicines.map((medicine) => (
                      <tr
                        key={medicine._id}
                        className="dashboard-clickable-row"
                        onClick={() => window.location.assign("/admin/medicines")}
                        role="link"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            window.location.assign("/admin/medicines");
                          }
                        }}
                      >
                        <td>{medicine.name}</td>
                        <td>{medicine.batchNumber}</td>
                        <td>{medicine.quantity}</td>
                        <td className="text-danger">
                          {formatDate(medicine.expiryDate)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="text-center py-4">
                        No medicines expiring soon
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;