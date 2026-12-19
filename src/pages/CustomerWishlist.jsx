import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiActivity, FiArrowLeft, FiHeart, FiShoppingCart, FiTrash2 } from "react-icons/fi";

import api from "../services/api";
import { formatCurrency } from "../utils/helpers";

const fallbackImage = "/medicine-images/tablets.jpg";

const CustomerWishlist = () => {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadWishlist = async () => {
    setError("");
    try {
      const response = await api.get("/customer/wishlist");
      setWishlist(response.data.wishlist);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Could not load your wishlist."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, []);

  const setBusy = (id, busy) => {
    setBusyIds((current) => {
      const next = new Set(current);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const removeProduct = async (product) => {
    setBusy(product._id, true);
    setError("");
    setMessage("");
    try {
      const response = await api.delete(`/customer/wishlist/${product._id}`);
      setWishlist(response.data.wishlist);
      setMessage(`${product.name} was removed from your wishlist.`);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Could not remove this product."
      );
    } finally {
      setBusy(product._id, false);
    }
  };

  const addToCart = async (product) => {
    setBusy(product._id, true);
    setError("");
    setMessage("");
    try {
      await api.post("/customer/cart/items", {
        medicineId: product._id,
        quantity: 1
      });
      setMessage(`${product.name} was added to your cart.`);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Could not add this product to your cart."
      );
    } finally {
      setBusy(product._id, false);
    }
  };

  return (
    <main className="customer-wishlist-page animate-page-enter motion-reduce:animate-none">
      <header className="customer-product-header">
        <Link className="customer-store-brand" to="/customer" aria-label="Pharma Medicine Management System home">
          <span className="customer-store-logo">
            <img src="/pharma-medicine-logo.png" alt="" />
          </span>
          <span className="customer-brand-copy">
            <strong>Pharma Medicine</strong>
            <small>Saved products</small>
          </span>
        </Link>
        <Link className="customer-product-back" to="/customer">
          <FiArrowLeft /> Back to pharmacy
        </Link>
      </header>

      <div className="customer-wishlist-content">
        <div className="customer-wishlist-heading">
          <span className="profile-eyebrow"><FiHeart /> YOUR SAVED ITEMS</span>
          <h1>My wishlist</h1>
          <p>Products you save are kept with your account.</p>
        </div>

        {message && <div className="alert alert-success" role="status">{message}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        {loading ? (
          <div className="customer-product-state" role="status">Loading your wishlist...</div>
        ) : wishlist.length === 0 ? (
          <div className="customer-wishlist-empty">
            <FiHeart />
            <h2>Your wishlist is empty</h2>
            <p>Save products from the pharmacy catalog and they’ll appear here.</p>
            <Link to="/customer">Browse products</Link>
          </div>
        ) : (
          <div className="customer-wishlist-grid">
            {wishlist.map((product) => (
              <article className="customer-wishlist-card" key={product._id}>
                <Link to={`/customer/products/${product._id}`} className="customer-wishlist-photo">
                  <img
                    src={product.hasProductPhoto ? product.imageUrl : fallbackImage}
                    alt={product.hasProductPhoto
                      ? `${product.name} product photo`
                      : "Illustrative photo of medicine tablets; actual product may differ"}
                    loading="lazy"
                  />
                </Link>
                <div className="customer-wishlist-card-content">
                  <span>{product.category}</span>
                  <Link to={`/customer/products/${product._id}`} className="customer-wishlist-product-name">
                    {product.name}
                  </Link>
                  {product.genericName && <small>{product.genericName}</small>}
                  <strong>{formatCurrency(product.sellingPrice)}</strong>
                  {product.inStock ? (
                    <small className="customer-wishlist-stock">
                      In stock · {product.availableQuantity} available
                    </small>
                  ) : (
                    <small className="customer-wishlist-unavailable">Currently unavailable</small>
                  )}
                  <div className="customer-wishlist-actions">
                    <button
                      type="button"
                      onClick={() => addToCart(product)}
                      disabled={!product.inStock || busyIds.has(product._id)}
                    >
                      <FiShoppingCart /> Add to cart
                    </button>
                    <button
                      type="button"
                      className="remove"
                      onClick={() => removeProduct(product)}
                      disabled={busyIds.has(product._id)}
                      aria-label={`Remove ${product.name} from wishlist`}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};

export default CustomerWishlist;
