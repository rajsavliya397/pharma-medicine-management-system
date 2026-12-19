import { useEffect, useState } from "react";
import { FiClipboard, FiPackage } from "react-icons/fi";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { formatCurrency, formatDate } from "../utils/helpers";

const orderStatuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "return_requested",
  "returned"
];
const nextStatuses = {
  confirmed: ["processing"],
  processing: ["shipped"],
  shipped: ["delivered"]
};
const labelStatus = (status) => status.replace(/_/g, " ");

const AdminOrders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [nextStatus, setNextStatus] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [note, setNote] = useState("");
  const [offlineRefundConfirmed, setOfflineRefundConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadOrders = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/orders", {
        params: {
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          page,
          limit: 20
        }
      });
      setOrders(response.data.orders);
      setPages(Math.max(1, response.data.pages));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not load online orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(loadOrders, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [page, search, statusFilter]);

  const openOrder = (order) => {
    setSelectedOrder(order);
    setNextStatus("");
    setTrackingNumber(order.trackingNumber || "");
    setNote("");
    setOfflineRefundConfirmed(false);
    setError("");
  };

  const updateOrder = async (event) => {
    event.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        trackingNumber,
        ...(nextStatus ? { status: nextStatus, note } : {})
      };
      await api.patch(`/admin/orders/${selectedOrder._id}`, payload);
      setSelectedOrder(null);
      setNotice(`Order ${selectedOrder.orderNumber} updated.`);
      await loadOrders();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update this order.");
    } finally {
      setSaving(false);
    }
  };

  const resolveOrderRequest = async (type, decision) => {
    if (!selectedOrder) return;
    if (
      decision === "approve" &&
      !window.confirm(
        type === "cancellation"
          ? "Approve cancellation? Paid online orders will be refunded and reserved stock restored."
          : "Approve return? A refund will be issued for paid online orders. Returned medicine will not be restocked."
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await api.patch(
        `/admin/orders/${selectedOrder._id}/requests/${type}`,
        {
          decision,
          note,
          offlineRefundConfirmed
        }
      );
      setSelectedOrder({
        ...response.data.order,
        user: selectedOrder.user,
        payment: selectedOrder.payment || null
      });
      const decisionLabel = decision === "approve" ? "approved" : "rejected";
      setNotice(
        `${type === "cancellation" ? "Cancellation" : "Return"} request ${decisionLabel} for ${selectedOrder.orderNumber}.`
      );
      setNote("");
      setOfflineRefundConfirmed(false);
      await loadOrders();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not resolve this request.");
    } finally {
      setSaving(false);
    }
  };

  const availableNextStatuses = selectedOrder
    ? nextStatuses[selectedOrder.status] || []
    : [];
  const paymentMethod = (order) => {
    const provider = order.payment?.provider;
    if (provider === "cod") return "Cash on delivery";
    if (provider === "razorpay") return "UPI";
    if (provider === "stripe") return "Stripe";
    return provider || "—";
  };
  const canManageOrders = ["admin", "pharmacist"].includes(user?.role);

  return (
    <>
      <div className="page-heading">
        <div>
          <h3>Online Orders</h3>
          <p>Review customer orders and update fulfillment status.</p>
        </div>
        <span className="badge text-bg-light">{orders.length} shown</span>
      </div>

      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {error && !selectedOrder && <div className="alert alert-danger" role="alert">{error}</div>}

      <section className="content-card">
        <div className="row g-2 mb-3">
          <div className="col-md-6">
            <label className="visually-hidden" htmlFor="admin-orders-search">Search orders</label>
            <input
              id="admin-orders-search"
              className="form-control"
              placeholder="Search order number, customer or email"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="col-md-3">
            <label className="visually-hidden" htmlFor="admin-orders-status">Filter by status</label>
            <select
              id="admin-orders-status"
              className="form-select"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              {orderStatuses.map((status) => (
                <option key={status} value={status}>{labelStatus(status)}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-5" role="status">Loading orders...</div>
        ) : (
          <div className="table-container">
            <table className="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Payment</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Manage</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td>
                      <strong>{order.orderNumber}</strong>
                      <small className="d-block text-muted">{order.items.length} line(s)</small>
                    </td>
                    <td>
                      {order.user?.name || "Customer"}
                      <small className="d-block text-muted">{order.user?.email || ""}</small>
                    </td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td>
                      {paymentMethod(order)}
                      <small className="d-block text-muted text-capitalize">
                        {order.paymentStatus}
                      </small>
                    </td>
                    <td className="fw-semibold">{formatCurrency(order.totalAmount)}</td>
                    <td className="text-capitalize">{labelStatus(order.status)}</td>
                    <td>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => openOrder(order)}>
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr><td colSpan="7" className="text-center py-5">No orders match these filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3">
            <button className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <span className="small text-muted">Page {page} of {pages}</span>
            <button className="btn btn-outline-secondary btn-sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        )}
      </section>

      {selectedOrder && (
        <div className="modal-backdrop-custom" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setSelectedOrder(null);
        }}>
          <section className="medicine-modal admin-commerce-modal" role="dialog" aria-modal="true" aria-labelledby="admin-order-title">
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h5 id="admin-order-title" className="fw-bold mb-1">Order {selectedOrder.orderNumber}</h5>
                <small className="text-muted">{selectedOrder.user?.name} · {selectedOrder.user?.email}</small>
              </div>
              <button className="btn-close" aria-label="Close order details" onClick={() => setSelectedOrder(null)} disabled={saving} />
            </div>

            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            <div className="admin-order-items">
              <h6><FiPackage /> Products</h6>
              {selectedOrder.items.map((item, index) => (
                <div className="admin-order-item" key={`${item.name}-${index}`}>
                  <span>{item.name}<small>Qty {item.quantity} · Batch {item.batchNumber}</small></span>
                  <strong>{formatCurrency(item.lineTotal)}</strong>
                </div>
              ))}
            </div>
            <div className="admin-order-address">
              <strong>Delivery address</strong>
              <span>
                {selectedOrder.shippingAddress.fullName} · {selectedOrder.shippingAddress.phone}<br />
                {selectedOrder.shippingAddress.addressLine1}
                {selectedOrder.shippingAddress.addressLine2 ? `, ${selectedOrder.shippingAddress.addressLine2}` : ""}<br />
                {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state} {selectedOrder.shippingAddress.postalCode}
              </span>
            </div>
            <div className="admin-order-total">
              <span><FiClipboard /> Total · {paymentMethod(selectedOrder)} ({selectedOrder.paymentStatus})</span>
              <strong>{formatCurrency(selectedOrder.totalAmount)}</strong>
            </div>
            {selectedOrder.statusHistory?.length > 0 && (
              <section className="order-status-history" aria-label="Order status history">
                <h2>Order updates</h2>
                <ol>
                  {selectedOrder.statusHistory.map((event, index) => (
                    <li key={`${event.status}-${event.changedAt}-${index}`}>
                      <strong>{labelStatus(event.status)}</strong>
                      <small>{formatDate(event.changedAt)}</small>
                      {event.note && <span>{event.note}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {["cancellation", "return"].map((type) => {
              const request = selectedOrder[
                type === "cancellation" ? "cancellationRequest" : "returnRequest"
              ];
              if (!request || request.status === "none") return null;
              const isPending = ["pending", "processing"].includes(request.status);
              const needsOfflineRefund =
                selectedOrder.payment?.provider === "cod" &&
                (type === "return" || selectedOrder.paymentStatus === "paid");

              return (
                <section className="admin-order-request" key={type}>
                  <h6>{type === "cancellation" ? "Cancellation request" : "Return request"}</h6>
                  <p><strong>Status:</strong> <span className="text-capitalize">{request.status}</span></p>
                  {request.requestedAt && <small>Submitted {formatDate(request.requestedAt)}</small>}
                  {request.reason && <p className="admin-order-request-reason">{request.reason}</p>}
                  {request.resolutionNote && <p className="text-muted">{request.resolutionNote}</p>}
                  {isPending && canManageOrders && (
                    <div className="admin-order-request-actions">
                      {needsOfflineRefund && (
                        <label className="form-check">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            checked={offlineRefundConfirmed}
                            onChange={(event) => setOfflineRefundConfirmed(event.target.checked)}
                          />
                          <span className="form-check-label">
                            I have issued the cash refund outside this system.
                          </span>
                        </label>
                      )}
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          disabled={saving}
                          onClick={() => resolveOrderRequest(type, "reject")}
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={saving || (needsOfflineRefund && !offlineRefundConfirmed)}
                          onClick={() => resolveOrderRequest(type, "approve")}
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
            {canManageOrders ? (
              <form onSubmit={updateOrder} className="admin-order-update-form">
              <label className="form-label" htmlFor="admin-order-next-status">Next fulfillment status</label>
              <select
                id="admin-order-next-status"
                className="form-select"
                value={nextStatus}
                onChange={(event) => setNextStatus(event.target.value)}
              >
                <option value="">Keep {labelStatus(selectedOrder.status)}</option>
                {availableNextStatuses.map((status) => (
                  <option key={status} value={status}>{labelStatus(status)}</option>
                ))}
              </select>
              {(nextStatus === "shipped" || ["shipped", "delivered"].includes(selectedOrder.status)) && (
                <label className="form-label mt-3">
                  Tracking number (optional)
                  <input className="form-control mt-1" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} maxLength={100} />
                </label>
              )}
              {nextStatus && (
                <label className="form-label mt-3">
                  Customer-facing note (optional)
                  <textarea className="form-control mt-1" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows="2" />
                </label>
              )}
              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="btn btn-light" onClick={() => setSelectedOrder(null)} disabled={saving}>Close</button>
                <button type="submit" className="btn btn-success" disabled={saving || (!nextStatus && trackingNumber === (selectedOrder.trackingNumber || ""))}>
                  {saving ? "Saving..." : "Save order"}
                </button>
              </div>
              </form>
            ) : (
              <p className="text-muted small mt-3 mb-0">Your role has read-only access to online orders.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
};

export default AdminOrders;
