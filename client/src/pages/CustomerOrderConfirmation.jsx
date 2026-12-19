import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { FiActivity, FiCheckCircle, FiPackage } from "react-icons/fi";

import api from "../services/api";
import { formatCurrency, formatDate } from "../utils/helpers";

const getOrderHeadline = (order) => {
  if (order.status === "cancelled") {
    if (order.paymentStatus === "refunded") return "Payment refunded; order not completed";
    if (order.paymentStatus === "partially_refunded") return "Cancellation approved; partial refund issued";
    if (order.paymentStatus === "refund_pending") return "Cancellation approved; refund processing";
    if (order.paymentStatus === "refund_failed") return "Cancellation approved; refund needs attention";
    if (order.paymentStatus === "failed") return "Payment failed; order not placed";
    return "This order was cancelled";
  }
  if (order.status === "returned") {
    if (order.paymentStatus === "refunded") return "Return approved; payment refunded";
    if (order.paymentStatus === "refund_pending") return "Return approved; refund processing";
    if (order.paymentStatus === "refund_failed") return "Return approved; refund needs attention";
    if (order.paymentStatus === "partially_refunded") return "Return approved; partial refund issued";
    return "Your return was approved";
  }
  if (order.status === "confirmed") return "Thank you for your order";
  if (order.status === "processing") return "Your order is being prepared";
  if (order.status === "shipped") return "Your order is on its way";
  if (order.status === "delivered") return "Your order was delivered";
  return "Your order is awaiting payment";
};

const getOrderMessage = (order) => {
  if (order.status === "returned" && order.paymentStatus === "refund_pending") {
    return "The pharmacy approved your return. The refund is processing with the payment provider.";
  }
  if (order.status === "returned" && order.paymentStatus === "refund_failed") {
    return "The pharmacy approved your return, but the payment provider could not complete the refund. Contact the pharmacy for help.";
  }
  if (order.status === "returned" && order.paymentStatus === "partially_refunded") {
    return "The pharmacy approved your return and a partial refund has been issued. Contact the pharmacy if you have questions.";
  }
  if (order.status === "returned") {
    return "The pharmacy approved your return. Returned medicines are not added back to saleable stock.";
  }
  if (order.status === "cancelled" && order.paymentStatus === "refunded") {
    return "Stock changed before the order could be fulfilled. A refund was issued to your original payment method.";
  }
  if (order.status === "cancelled" && order.paymentStatus === "refund_pending") {
    return "Your cancellation was approved. The refund is processing with the payment provider.";
  }
  if (order.status === "cancelled" && order.paymentStatus === "partially_refunded") {
    return "Your cancellation was approved and a partial refund has been issued. Contact the pharmacy if you have questions.";
  }
  if (order.status === "cancelled" && order.paymentStatus === "refund_failed") {
    return "Your cancellation was approved, but the payment provider could not complete the refund. Contact the pharmacy for help.";
  }
  if (order.status === "cancelled" && order.paymentStatus === "failed") {
    return "The payment could not be completed, so the order was not placed. You can try again from the store.";
  }
  if (order.status === "cancelled") return "This order will not be fulfilled.";
  if (order.status === "confirmed") {
    return "We have saved your order and will send an update to your registered email.";
  }
  if (order.status === "processing") return "The pharmacy is preparing your items.";
  if (order.status === "shipped") {
    return order.trackingNumber
      ? "Your order has shipped. Use the tracking number below to follow its delivery."
      : "Your order has shipped.";
  }
  if (order.status === "delivered") return "Your order has been delivered.";
  return "We are waiting for payment confirmation. This page can be refreshed to check again.";
};

const CustomerOrderConfirmation = () => {
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [requestNotice, setRequestNotice] = useState("");

  useEffect(() => {
    let active = true;
    const loadOrder = async () => {
      setLoading(true);
      setError("");
      try {
        const paymentIntentId = searchParams.get("payment_intent");
        if (paymentIntentId) {
          try {
            await api.post("/customer/checkout/stripe/confirm", { paymentIntentId });
          } catch (requestError) {
            if (requestError.response?.data?.code !== "PAYMENT_NOT_COMPLETE") {
              setError(
                requestError.response?.data?.message ||
                  "Your payment is processing. Refresh this page shortly."
              );
            }
          }
        }
        const response = await api.get(`/customer/orders/${orderId}`);
        if (active) setOrder(response.data.order);
      } catch (requestError) {
        if (active) {
          setError(requestError.response?.data?.message || "Could not load this order.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadOrder();
    return () => {
      active = false;
    };
  }, [orderId, searchParams]);

  const requestOrderChange = async (type) => {
    if (!order) return;
    setRequesting(true);
    setRequestError("");
    setRequestNotice("");
    try {
      const response = await api.post(
        `/customer/orders/${order.id}/${type}-request`,
        { reason: requestReason }
      );
      setOrder(response.data.order);
      setRequestReason("");
      setRequestNotice(
        type === "cancellation"
          ? "Your cancellation request was sent to the pharmacy."
          : "Your return request was sent to the pharmacy."
      );
    } catch (requestErrorResponse) {
      setRequestError(
        requestErrorResponse.response?.data?.message ||
          "Could not submit your request. Please try again."
      );
    } finally {
      setRequesting(false);
    }
  };

  const cancellationRequestOpen = ["pending", "processing", "approved"].includes(
    order?.cancellationRequest?.status
  );
  const returnRequestOpen = ["pending", "processing", "approved"].includes(
    order?.returnRequest?.status
  );
  const canRequestCancellation =
    ["confirmed", "processing"].includes(order?.status) &&
    !cancellationRequestOpen;
  const canRequestReturn =
    order?.returnRequestEligible &&
    !returnRequestOpen;
  const requestType = canRequestCancellation
    ? "cancellation"
    : canRequestReturn
      ? "return"
      : "";

  return (
    <main className="order-confirmation-page animate-page-enter motion-reduce:animate-none">
      <header className="checkout-header">
        <Link className="customer-store-brand" to="/customer" aria-label="Pharma Medicine Management System home">
          <span className="customer-store-logo">
            <img src="/pharma-medicine-logo.png" alt="" />
          </span>
          <span className="customer-brand-copy">
            <strong>Pharma Medicine</strong>
            <small>Order details</small>
          </span>
        </Link>
        <Link className="checkout-back-link" to="/customer">Back to store</Link>
      </header>

      <section className="order-confirmation-card">
        {loading ? (
          <div className="checkout-summary-empty" role="status">Loading your order...</div>
        ) : error && !order ? (
          <div className="alert alert-danger" role="alert">{error}</div>
        ) : order ? (
          <>
            <span className="order-confirmation-icon"><FiCheckCircle /></span>
            <span className="checkout-eyebrow">
              {order.status === "cancelled"
                ? "ORDER CANCELLED"
                : `ORDER ${order.status.replace(/_/g, " ").toUpperCase()}`}
            </span>
            <h1>{getOrderHeadline(order)}</h1>
            <p className="order-confirmation-intro">{getOrderMessage(order)}</p>
            {error && <div className="alert alert-warning" role="status">{error}</div>}
            <div className="order-confirmation-meta">
              <span><small>Order number</small><strong>{order.orderNumber}</strong></span>
              <span><small>Placed</small><strong>{formatDate(order.createdAt)}</strong></span>
              <span><small>Payment</small><strong>{order.paymentMethod === "cod" ? "Cash on delivery" : order.paymentMethod === "razorpay" ? "UPI" : order.paymentMethod === "stripe" ? "Card" : "Pending"}</strong></span>
              <span><small>Payment status</small><strong>{order.paymentStatus}</strong></span>
              {order.trackingNumber && <span><small>Tracking number</small><strong>{order.trackingNumber}</strong></span>}
            </div>
            <section className="order-confirmation-items">
              <h2><FiPackage /> Items</h2>
              {order.items.map((item, index) => (
                <div className="checkout-summary-item" key={`${item.name}-${index}`}>
                  <span>{item.name}<small>Qty {item.quantity} × {formatCurrency(item.unitPrice)}</small></span>
                  <strong>{formatCurrency(item.lineTotal)}</strong>
                </div>
              ))}
            </section>
            <dl className="checkout-totals confirmation-totals">
              <div><dt>Subtotal</dt><dd>{formatCurrency(order.subtotal)}</dd></div>
              {order.discountAmount > 0 && <div><dt>Discount</dt><dd>−{formatCurrency(order.discountAmount)}</dd></div>}
              <div><dt>Delivery</dt><dd>{order.shippingAmount ? formatCurrency(order.shippingAmount) : "Free"}</dd></div>
              {order.taxAmount > 0 && <div><dt>Tax</dt><dd>{formatCurrency(order.taxAmount)}</dd></div>}
              <div className="checkout-grand-total"><dt>Total</dt><dd>{formatCurrency(order.totalAmount)}</dd></div>
            </dl>
            <div className="order-confirmation-address">
              <strong>Delivery address</strong>
              <span>
                {order.shippingAddress.fullName} · {order.shippingAddress.phone}<br />
                {order.shippingAddress.addressLine1}
                {order.shippingAddress.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ""}<br />
                {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}
              </span>
            </div>
            {order.statusHistory?.length > 0 && (
              <section className="order-status-history" aria-label="Order status history">
                <h2>Order updates</h2>
                <ol>
                  {order.statusHistory.map((event, index) => (
                    <li key={`${event.status}-${event.changedAt}-${index}`}>
                      <strong>{event.status.replace(/_/g, " ")}</strong>
                      <small>{formatDate(event.changedAt)}</small>
                      {event.note && <span>{event.note}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {requestError && <div className="alert alert-danger" role="alert">{requestError}</div>}
            {requestNotice && <div className="alert alert-success" role="status">{requestNotice}</div>}
            {(order.cancellationRequest?.status !== "none" ||
              order.returnRequest?.status !== "none") && (
              <section className="customer-order-requests" aria-label="Order requests">
                <h2>Cancellation and return requests</h2>
                {order.cancellationRequest?.status !== "none" && (
                  <p>
                    <strong>Cancellation:</strong>{" "}
                    <span className="text-capitalize">{order.cancellationRequest.status}</span>
                    {order.cancellationRequest.reason
                      ? ` · ${order.cancellationRequest.reason}`
                      : ""}
                    {order.cancellationRequest.resolutionNote
                      ? ` · ${order.cancellationRequest.resolutionNote}`
                      : ""}
                  </p>
                )}
                {order.returnRequest?.status !== "none" && (
                  <p>
                    <strong>Return:</strong>{" "}
                    <span className="text-capitalize">{order.returnRequest.status}</span>
                    {order.returnRequest.reason ? ` · ${order.returnRequest.reason}` : ""}
                    {order.returnRequest.resolutionNote
                      ? ` · ${order.returnRequest.resolutionNote}`
                      : ""}
                  </p>
                )}
              </section>
            )}
            {requestType && (
              <form
                className="customer-order-request-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  requestOrderChange(requestType);
                }}
              >
                <h2>
                  {requestType === "cancellation"
                    ? "Request order cancellation"
                    : "Request a return"}
                </h2>
                <p>
                  {requestType === "cancellation"
                    ? "You can request cancellation before the order ships. The pharmacy will review it."
                    : "Submit your return request within the return window. The pharmacy will review it before any refund."}
                </p>
                <label className="form-label" htmlFor="order-request-reason">
                  Reason
                </label>
                <textarea
                  id="order-request-reason"
                  className="form-control"
                  value={requestReason}
                  onChange={(event) => setRequestReason(event.target.value)}
                  minLength={5}
                  maxLength={500}
                  rows={3}
                  required
                />
                <button
                  className="btn btn-outline-primary mt-3"
                  type="submit"
                  disabled={requesting || requestReason.trim().length < 5}
                >
                  {requesting ? "Submitting..." : `Submit ${requestType} request`}
                </button>
              </form>
            )}
            {!requestType &&
              order.status === "delivered" &&
              !returnRequestOpen &&
              !order.returnRequestEligible && (
                <p className="customer-order-return-expired">
                  The return request window for this order has ended.
                </p>
              )}
            <div className="order-confirmation-actions">
              <Link className="checkout-primary-button" to="/customer/orders">
                View all orders
              </Link>
              <Link className="checkout-back-link" to="/customer">
                Continue shopping
              </Link>
            </div>
          </>
        ) : null}
      </section>
    </main>
  );
};

export default CustomerOrderConfirmation;
