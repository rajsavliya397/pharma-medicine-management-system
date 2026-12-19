import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiActivity,
  FiArrowLeft,
  FiArrowRight,
  FiClipboard,
  FiRefreshCw
} from "react-icons/fi";

import api from "../services/api";
import { formatCurrency, formatDate } from "../utils/helpers";

const labelStatus = (status) => status.replace(/_/g, " ");

const CustomerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const loadOrders = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await api.get("/customer/orders", {
          params: { page, limit: 10 }
        });
        if (active) {
          setOrders(response.data.orders);
          setPages(Math.max(1, response.data.pages));
        }
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || "Could not load your orders.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadOrders();
    return () => {
      active = false;
    };
  }, [page]);

  return (
    <main className="customer-orders-page animate-page-enter motion-reduce:animate-none">
      <header className="checkout-header">
        <Link className="customer-store-brand" to="/customer" aria-label="Pharma Medicine Management System home">
          <span className="customer-store-logo">
            <img src="/pharma-medicine-logo.png" alt="" />
          </span>
          <span className="customer-brand-copy">
            <strong>Pharma Medicine</strong>
            <small>Customer account</small>
          </span>
        </Link>
        <Link className="checkout-back-link" to="/customer">
          <FiArrowLeft /> Back to store
        </Link>
      </header>

      <section className="customer-orders-content">
        <div className="customer-orders-heading">
          <div>
            <span className="profile-eyebrow"><FiClipboard /> ORDER HISTORY</span>
            <h1>Your orders</h1>
            <p>Track fulfillment updates from your pharmacy in one place.</p>
          </div>
        </div>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        {loading ? (
          <div className="customer-orders-state" role="status">Loading your orders...</div>
        ) : orders.length ? (
          <div className="customer-order-list">
            {orders.map((order) => (
              <article className="customer-order-card" key={order.id}>
                <div className="customer-order-card-heading">
                  <div>
                    <span className="customer-order-number">{order.orderNumber}</span>
                    <small>Placed {formatDate(order.createdAt)}</small>
                  </div>
                  <span className={`customer-order-status status-${order.status}`}>
                    {labelStatus(order.status)}
                  </span>
                </div>

                <div className="customer-order-card-body">
                  <div className="customer-order-summary">
                    <strong>
                      {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                    </strong>
                    <p>
                      {order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}
                    </p>
                  </div>
                  <div className="customer-order-total">
                    <small>Order total</small>
                    <strong>{formatCurrency(order.totalAmount)}</strong>
                  </div>
                </div>

                <div className="customer-order-card-footer">
                  <span>
                    Payment: {order.paymentMethod === "cod"
                      ? "Cash on delivery"
                      : order.paymentMethod === "razorpay"
                        ? "UPI"
                      : order.paymentMethod === "stripe"
                        ? "Card"
                        : order.paymentMethod || "Pending"}
                    {" · "}
                    <span className="text-capitalize">{order.paymentStatus}</span>
                  </span>
                  {order.trackingNumber && (
                    <span className="customer-order-tracking">
                      Tracking: <strong>{order.trackingNumber}</strong>
                    </span>
                  )}
                  {["pending", "processing"].includes(order.cancellationRequest?.status) && (
                    <span className="customer-order-request-state">Cancellation request pending</span>
                  )}
                  {["pending", "processing"].includes(order.returnRequest?.status) && (
                    <span className="customer-order-request-state">Return request pending</span>
                  )}
                  <Link
                    className="customer-order-details-link"
                    to={`/customer/orders/${order.id}/confirmation`}
                  >
                    View updates <FiArrowRight />
                  </Link>
                </div>
              </article>
            ))}

            {pages > 1 && (
              <div className="customer-orders-pagination">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>
                <span>Page {page} of {pages}</span>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  disabled={page >= pages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="customer-orders-state customer-orders-empty">
            <FiRefreshCw aria-hidden="true" />
            <h2>No orders yet</h2>
            <p>
              Orders you place from the store will appear here with the latest fulfillment updates.
            </p>
            <Link className="checkout-primary-button" to="/customer">
              Browse medicines
            </Link>
          </div>
        )}
      </section>
    </main>
  );
};

export default CustomerOrders;
