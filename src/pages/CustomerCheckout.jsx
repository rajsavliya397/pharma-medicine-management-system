import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiActivity, FiArrowLeft, FiShield } from "react-icons/fi";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { formatCurrency } from "../utils/helpers";

let razorpayScriptPromise;

const loadRazorpayCheckout = () => {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        reject(new Error("Razorpay Checkout did not load correctly."));
      }
    };
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout."));
    document.body.appendChild(script);
  }).catch((error) => {
    razorpayScriptPromise = null;
    throw error;
  });

  return razorpayScriptPromise;
};

const emptyAddress = {
  fullName: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India"
};

const CustomerCheckout = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const addresses = user?.addresses || [];
  const preferredAddress = addresses.find((address) => address.isDefault) || addresses[0];
  const [useNewAddress, setUseNewAddress] = useState(addresses.length === 0);
  const [addressId, setAddressId] = useState(preferredAddress?._id || "");
  const [shippingAddress, setShippingAddress] = useState(emptyAddress);
  const [shippingMethod, setShippingMethod] = useState("standard");
  const [couponCode, setCouponCode] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [quote, setQuote] = useState(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [creatingPayment, setCreatingPayment] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [error, setError] = useState("");
  const idempotencyKey = useRef("");

  const invalidateQuote = () => {
    setQuote(null);
    idempotencyKey.current = "";
    setError("");
  };

  const updateAddress = (field, value) => {
    setShippingAddress((current) => ({ ...current, [field]: value }));
    invalidateQuote();
  };

  const checkoutPayload = () => ({
    ...(useNewAddress ? { shippingAddress } : { addressId }),
    shippingMethod,
    couponCode: couponCode.trim(),
    customerNote: customerNote.trim()
  });

  const getIdempotencyKey = () => {
    if (!idempotencyKey.current) {
      idempotencyKey.current = window.crypto.randomUUID();
    }
    return idempotencyKey.current;
  };

  const reviewOrder = async (event) => {
    event.preventDefault();
    setLoadingQuote(true);
    setError("");
    setQuote(null);
    idempotencyKey.current = "";
    try {
      const response = await api.post("/customer/checkout/quote", checkoutPayload());
      setQuote(response.data.quote);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not calculate your order total.");
    } finally {
      setLoadingQuote(false);
    }
  };

  const payByUpi = async () => {
    setCreatingPayment(true);
    setError("");
    try {
      const Razorpay = await loadRazorpayCheckout();
      const response = await api.post("/customer/checkout/razorpay/order", {
        ...checkoutPayload(),
        idempotencyKey: getIdempotencyKey()
      });
      if (response.data.order) {
        handlePaymentComplete(response.data.order);
        return;
      }
      const selectedAddress = useNewAddress
        ? shippingAddress
        : addresses.find((address) => address._id === addressId);
      const checkout = new Razorpay({
        key: response.data.keyId,
        amount: response.data.amount,
        currency: response.data.currency,
        name: "Pharma Medicine",
        description: `Order ${response.data.orderNumber}`,
        order_id: response.data.razorpayOrderId,
        method: "upi",
        prefill: {
          name: selectedAddress?.fullName || user?.name || "",
          email: user?.email || "",
          contact: selectedAddress?.phone || ""
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: "Pay via UPI",
                instruments: [{ method: "upi" }]
              }
            },
            sequence: ["block.upi"],
            preferences: { show_default_blocks: false }
          }
        },
        theme: { color: "#157b72" },
        handler: async (paymentResponse) => {
          setCreatingPayment(true);
          setError("");
          try {
            const confirmation = await api.post(
              "/customer/checkout/razorpay/confirm",
              paymentResponse
            );
            handlePaymentComplete(confirmation.data.order);
          } catch (requestError) {
            const code = requestError.response?.data?.code;
            if (["PAYMENT_REFUNDED", "PAYMENT_REFUND_PENDING"].includes(code)) {
              navigate(`/customer/orders/${response.data.orderId}/confirmation`);
              return;
            }
            setError(
              requestError.response?.data?.message ||
                "UPI payment confirmation is still processing. Check your orders before retrying."
            );
          } finally {
            setCreatingPayment(false);
          }
        },
        modal: {
          ondismiss: () => setCreatingPayment(false)
        }
      });
      checkout.on("payment.failed", (paymentFailure) => {
        setError(
          paymentFailure.error?.description ||
            "UPI payment could not be completed. Please try again."
        );
      });
      checkout.open();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Could not start the UPI payment."
      );
    } finally {
      setCreatingPayment(false);
    }
  };

  const placeCodOrder = async () => {
    setCreatingOrder(true);
    setError("");
    try {
      const response = await api.post("/customer/checkout/cod", {
        ...checkoutPayload(),
        idempotencyKey: getIdempotencyKey()
      });
      navigate(`/customer/orders/${response.data.order.id}/confirmation`, {
        state: { order: response.data.order }
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not place your order.");
    } finally {
      setCreatingOrder(false);
    }
  };

  const handlePaymentComplete = (order) => {
    navigate(`/customer/orders/${order.id}/confirmation`, {
      state: { order }
    });
  };

  return (
    <main className="checkout-page animate-page-enter motion-reduce:animate-none">
      <header className="checkout-header">
        <Link className="customer-store-brand" to="/customer" aria-label="Pharma Medicine Management System home">
          <span className="customer-store-logo">
            <img src="/pharma-medicine-logo.png" alt="" />
          </span>
          <span className="customer-brand-copy">
            <strong>Pharma Medicine</strong>
            <small>Secure checkout</small>
          </span>
        </Link>
        <Link className="checkout-back-link" to="/customer">
          <FiArrowLeft /> Back to store
        </Link>
      </header>

      <div className="checkout-content">
        <div className="checkout-heading">
          <span className="checkout-eyebrow"><FiShield /> SAFE AND SECURE</span>
          <h1>Complete your order</h1>
          <p>Delivery details and final pricing are confirmed by the pharmacy.</p>
        </div>

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        <div className="checkout-layout">
          <form className="checkout-panel checkout-details" onSubmit={reviewOrder}>
            <section>
              <div className="checkout-section-title">
                <span>1</span>
                <div><h2>Delivery details</h2><p>Choose where your order should go.</p></div>
              </div>
              {addresses.length > 0 && (
                <label className="checkout-field">
                  <span>Saved address</span>
                  <select
                    value={useNewAddress ? "new" : addressId}
                    onChange={(event) => {
                      const useNew = event.target.value === "new";
                      setUseNewAddress(useNew);
                      if (!useNew) setAddressId(event.target.value);
                      invalidateQuote();
                    }}
                  >
                    {addresses.map((address) => (
                      <option key={address._id} value={address._id}>
                        {address.label || "Saved"} — {address.addressLine1}, {address.city}
                      </option>
                    ))}
                    <option value="new">Enter a new address</option>
                  </select>
                </label>
              )}
              {useNewAddress && (
                <div className="checkout-address-grid">
                  <label className="checkout-field">
                    <span>Recipient name</span>
                    <input autoComplete="name" value={shippingAddress.fullName} onChange={(event) => updateAddress("fullName", event.target.value)} required maxLength={100} />
                  </label>
                  <label className="checkout-field">
                    <span>Phone number</span>
                    <input type="tel" autoComplete="tel" value={shippingAddress.phone} onChange={(event) => updateAddress("phone", event.target.value)} required maxLength={30} />
                  </label>
                  <label className="checkout-field checkout-field-wide">
                    <span>Address line 1</span>
                    <input autoComplete="address-line1" value={shippingAddress.addressLine1} onChange={(event) => updateAddress("addressLine1", event.target.value)} required maxLength={200} />
                  </label>
                  <label className="checkout-field checkout-field-wide">
                    <span>Address line 2 (optional)</span>
                    <input autoComplete="address-line2" value={shippingAddress.addressLine2} onChange={(event) => updateAddress("addressLine2", event.target.value)} maxLength={200} />
                  </label>
                  <label className="checkout-field">
                    <span>City</span>
                    <input autoComplete="address-level2" value={shippingAddress.city} onChange={(event) => updateAddress("city", event.target.value)} required maxLength={100} />
                  </label>
                  <label className="checkout-field">
                    <span>State</span>
                    <input autoComplete="address-level1" value={shippingAddress.state} onChange={(event) => updateAddress("state", event.target.value)} required maxLength={100} />
                  </label>
                  <label className="checkout-field">
                    <span>Postal code</span>
                    <input autoComplete="postal-code" value={shippingAddress.postalCode} onChange={(event) => updateAddress("postalCode", event.target.value)} required maxLength={20} />
                  </label>
                  <label className="checkout-field">
                    <span>Country</span>
                    <input autoComplete="country-name" value={shippingAddress.country} onChange={(event) => updateAddress("country", event.target.value)} required maxLength={100} />
                  </label>
                </div>
              )}
              {!useNewAddress && preferredAddress && (
                <div className="checkout-selected-address">
                  <strong>{addresses.find((address) => address._id === addressId)?.fullName}</strong>
                  <span>
                    {addresses.find((address) => address._id === addressId)?.addressLine1},{" "}
                    {addresses.find((address) => address._id === addressId)?.city},{" "}
                    {addresses.find((address) => address._id === addressId)?.postalCode}
                  </span>
                </div>
              )}
            </section>

            <section>
              <div className="checkout-section-title">
                <span>2</span>
                <div><h2>Delivery and offers</h2><p>Select a delivery speed and apply an eligible coupon.</p></div>
              </div>
              <div className="checkout-address-grid">
                <label className="checkout-field">
                  <span>Delivery method</span>
                  <select value={shippingMethod} onChange={(event) => {
                    setShippingMethod(event.target.value);
                    invalidateQuote();
                  }}>
                    <option value="standard">Standard delivery</option>
                    <option value="express">Express delivery</option>
                    <option value="pickup">Pharmacy pickup</option>
                  </select>
                </label>
                <label className="checkout-field">
                  <span>Coupon code</span>
                  <input value={couponCode} onChange={(event) => {
                    setCouponCode(event.target.value);
                    invalidateQuote();
                  }} maxLength={40} autoCapitalize="characters" />
                </label>
              </div>
              <label className="checkout-field checkout-note-field">
                <span>Order note (optional)</span>
                <textarea value={customerNote} onChange={(event) => {
                  setCustomerNote(event.target.value);
                  invalidateQuote();
                }} rows="3" maxLength={1000} />
              </label>
            </section>

            <button className="checkout-secondary-button" type="submit" disabled={loadingQuote}>
              {loadingQuote ? "Checking current prices..." : "Review order total"}
            </button>
          </form>

          <aside className="checkout-panel checkout-summary">
            <div className="checkout-section-title">
              <span>3</span>
              <div><h2>Order summary</h2><p>{quote ? `${quote.items.length} product line(s)` : "Review delivery details to see totals."}</p></div>
            </div>
            {quote ? (
              <>
                <div className="checkout-summary-items">
                  {quote.items.map((item) => (
                    <div className="checkout-summary-item" key={item.medicine._id}>
                      <span>{item.medicine.name}<small>Qty {item.quantity} × {formatCurrency(item.unitPrice)}</small></span>
                      <strong>{formatCurrency(item.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
                <dl className="checkout-totals">
                  <div><dt>Subtotal</dt><dd>{formatCurrency(quote.subtotal)}</dd></div>
                  {quote.discountAmount > 0 && <div><dt>Discount ({quote.couponCode})</dt><dd>−{formatCurrency(quote.discountAmount)}</dd></div>}
                  <div><dt>Delivery</dt><dd>{quote.shippingAmount ? formatCurrency(quote.shippingAmount) : "Free"}</dd></div>
                  {quote.taxAmount > 0 && <div><dt>Tax</dt><dd>{formatCurrency(quote.taxAmount)}</dd></div>}
                  <div className="checkout-grand-total"><dt>Total</dt><dd>{formatCurrency(quote.totalAmount)}</dd></div>
                </dl>

                <div className="checkout-payment-choice">
                  <h3>Payment method</h3>
                  <button
                    type="button"
                    className="checkout-primary-button"
                    onClick={payByUpi}
                    disabled={creatingPayment || creatingOrder}
                  >
                    {creatingPayment ? "Preparing UPI payment..." : "Pay by UPI"}
                  </button>
                  <div className="checkout-payment-divider"><span>or</span></div>
                  <button
                    type="button"
                    className="checkout-cod-button"
                    onClick={placeCodOrder}
                    disabled={creatingOrder || creatingPayment}
                  >
                    {creatingOrder ? "Placing order..." : "Place order — cash on delivery"}
                  </button>
                </div>
              </>
            ) : (
              <div className="checkout-summary-empty">
                <p>Current stock and final prices are checked when you review your order.</p>
              </div>
            )}
            <p className="checkout-security-note"><FiShield /> Your final total is calculated securely by the pharmacy.</p>
          </aside>
        </div>
        <Link className="checkout-mobile-back" to="/customer"><FiArrowLeft /> Continue shopping</Link>
      </div>
    </main>
  );
};

export default CustomerCheckout;
