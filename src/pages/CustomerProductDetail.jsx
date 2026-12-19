import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  FiActivity,
  FiArrowLeft,
  FiCheckCircle,
  FiHeart,
  FiInfo,
  FiShoppingCart,
  FiShield,
  FiStar
} from "react-icons/fi";

import api from "../services/api";
import { formatCurrency, formatDate } from "../utils/helpers";

const fallbackImage = "/medicine-images/tablets.jpg";

const CustomerProductDetail = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [failedRelatedImages, setFailedRelatedImages] = useState(() => new Set());
  const [wishlistSaved, setWishlistSaved] = useState(false);
  const [cartSaving, setCartSaving] = useState(false);
  const [wishlistSaving, setWishlistSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    api.get(`/customer/products/${id}`)
      .then((response) => {
        if (!active) return;
        setProduct(response.data.product);
        setReviews(response.data.reviews);
        setRelatedProducts(response.data.relatedProducts);
        setSelectedImage(0);
        setImageFailed(false);
        setFailedRelatedImages(new Set());
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not load this product. Please try again."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    api.get("/customer/wishlist")
      .then((response) => {
        if (active) {
          setWishlistSaved(
            response.data.wishlist.some((item) => item._id === id)
          );
        }
      })
      .catch((requestError) => {
        if (active) {
          setActionError(
            requestError.response?.data?.message ||
              "Could not load wishlist status."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  const addToCart = async () => {
    setCartSaving(true);
    setActionError("");
    setActionMessage("");
    try {
      await api.post("/customer/cart/items", {
        medicineId: product._id,
        quantity: 1
      });
      setActionMessage(`${product.name} was added to your cart.`);
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message || "Could not add this product to your cart."
      );
    } finally {
      setCartSaving(false);
    }
  };

  const toggleWishlist = async () => {
    setWishlistSaving(true);
    setActionError("");
    setActionMessage("");
    try {
      if (wishlistSaved) {
        await api.delete(`/customer/wishlist/${product._id}`);
        setWishlistSaved(false);
        setActionMessage("Removed from your wishlist.");
      } else {
        await api.post(`/customer/wishlist/${product._id}`);
        setWishlistSaved(true);
        setActionMessage("Saved to your wishlist.");
      }
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message || "Could not update your wishlist."
      );
    } finally {
      setWishlistSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="customer-product-page animate-page-enter motion-reduce:animate-none">
        <div className="customer-product-state" role="status">Loading product details...</div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="customer-product-page animate-page-enter motion-reduce:animate-none">
        <div className="customer-product-state customer-product-error" role="alert">
          <p>{error || "Product not found."}</p>
          <Link to="/customer"><FiArrowLeft /> Back to the pharmacy</Link>
        </div>
      </main>
    );
  }

  const gallery = [
    ...(product.imageUrl ? [{ url: product.imageUrl, alt: `${product.name} product image` }] : []),
    ...product.images
  ].filter((image, index, list) =>
    image.url && list.findIndex((candidate) => candidate.url === image.url) === index
  );
  const currentImage = gallery[selectedImage] || gallery[0];
  const displayImage = !imageFailed && currentImage ? currentImage.url : fallbackImage;
  const hasProductPhoto = Boolean(!imageFailed && currentImage);

  return (
    <main className="customer-product-page animate-page-enter motion-reduce:animate-none">
      <header className="customer-product-header">
        <Link className="customer-store-brand" to="/customer" aria-label="Pharma Medicine Management System home">
          <span className="customer-store-logo">
            <img src="/pharma-medicine-logo.png" alt="" />
          </span>
          <span className="customer-brand-copy">
            <strong>Pharma Medicine</strong>
            <small>Health essentials, made simple</small>
          </span>
        </Link>
        <Link className="customer-product-back" to="/customer">
          <FiArrowLeft /> Back to pharmacy
        </Link>
      </header>

      <div className="customer-product-content">
        <nav className="customer-product-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/customer">Pharmacy</Link>
          <span>/</span>
          <span>{product.category}</span>
          <span>/</span>
          <Link to={`/customer/products/${product._id}`} aria-current="page">{product.name}</Link>
        </nav>

        <section className="customer-product-overview">
          <div className="customer-product-gallery">
            <div className="customer-product-main-image">
              <img
                src={displayImage}
                alt={hasProductPhoto
                  ? currentImage.alt || `${product.name} product photo`
                  : "Illustrative photo of medicine tablets; actual product may differ"}
                onError={() => setImageFailed(true)}
              />
              {!hasProductPhoto && <span>Illustrative photo</span>}
            </div>
            {gallery.length > 1 && (
              <div className="customer-product-thumbnails" aria-label="Product images">
                {gallery.map((image, index) => (
                  <button
                    key={image.url}
                    type="button"
                    className={index === selectedImage ? "active" : ""}
                    onClick={() => {
                      setSelectedImage(index);
                      setImageFailed(false);
                    }}
                    aria-label={`Show product image ${index + 1}`}
                    aria-pressed={index === selectedImage}
                  >
                    <img src={image.url} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="customer-product-summary">
            <span className="customer-section-kicker">{product.category}</span>
            <h1>{product.name}</h1>
            {product.genericName && <p className="customer-product-generic-name">{product.genericName}</p>}
            {product.manufacturer && (
              <p className="customer-product-brand-name">Brand / manufacturer: <strong>{product.manufacturer}</strong></p>
            )}
            <div className="customer-product-review-summary">
              <span className="customer-product-stars" aria-label={`${product.averageRating.toFixed(1)} out of 5`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <FiStar key={index} className={index < Math.round(product.averageRating) ? "filled" : ""} />
                ))}
              </span>
              <strong>{product.averageRating.toFixed(1)}</strong>
              <a href="#product-reviews">
                {product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"}
              </a>
            </div>

            <div className="customer-product-price-panel">
              <span>Price</span>
              <strong>{formatCurrency(product.sellingPrice)}</strong>
              <small>Price shown for currently available stock</small>
            </div>

            <div className={`customer-stock-status${product.inStock ? " available" : ""}`}>
              <FiCheckCircle />
              <span>
                {product.inStock
                  ? `Available now · ${product.availableQuantity} in stock`
                  : "Currently out of stock"}
              </span>
            </div>

            {product.prescriptionRequired && (
              <div className="customer-prescription-notice">
                <FiShield />
                Prescription required. Please consult your pharmacist.
              </div>
            )}

            <div className="customer-product-advice">
              <FiInfo />
              <p>For dosage and medicine-specific advice, follow the product label and speak with your pharmacist.</p>
            </div>

            {actionError && <div className="alert alert-danger py-2 mt-3" role="alert">{actionError}</div>}
            {actionMessage && (
              <div className="customer-product-action-message" role="status">
                {actionMessage} <Link to="/customer#customer-cart">View cart</Link>
              </div>
            )}
            <div className="customer-product-actions">
              <button
                type="button"
                className="customer-product-add-to-cart"
                onClick={addToCart}
                disabled={!product.inStock || cartSaving}
              >
                <FiShoppingCart />
                {cartSaving ? "Adding..." : "Add to cart"}
              </button>
              <button
                type="button"
                className={`customer-product-wishlist${wishlistSaved ? " active" : ""}`}
                onClick={toggleWishlist}
                disabled={wishlistSaving}
                aria-pressed={wishlistSaved}
              >
                <FiHeart />
                {wishlistSaving
                  ? "Saving..."
                  : wishlistSaved ? "Saved to wishlist" : "Add to wishlist"}
              </button>
            </div>
            <Link className="customer-product-back-button" to="/customer">
              <FiArrowLeft /> Continue browsing
            </Link>
          </div>
        </section>

        <section className="customer-product-description">
          <h2>Product information</h2>
          <p>
            {product.description ||
              `${product.name}${product.genericName ? ` contains ${product.genericName}` : ""}. Contact your pharmacist for complete usage, storage, and safety information.`}
          </p>
          <dl>
            <div><dt>Category</dt><dd>{product.category}</dd></div>
            {product.manufacturer && <div><dt>Manufacturer</dt><dd>{product.manufacturer}</dd></div>}
            {product.genericName && <div><dt>Generic name</dt><dd>{product.genericName}</dd></div>}
            <div><dt>Prescription</dt><dd>{product.prescriptionRequired ? "Required" : "Not indicated"}</dd></div>
          </dl>
        </section>

        <section className="customer-product-reviews" id="product-reviews">
          <div className="customer-product-section-heading">
            <div>
              <h2>Customer reviews</h2>
              <p>Only reviews approved by the pharmacy are shown.</p>
            </div>
            <strong><FiStar /> {product.averageRating.toFixed(1)} / 5</strong>
          </div>
          {reviews.length ? (
            <div className="customer-review-list">
              {reviews.map((review) => (
                <article className="customer-review-card" key={review._id}>
                  <div className="customer-review-heading">
                    <strong>{review.user?.name || "Pharma Medicine customer"}</strong>
                    <time dateTime={review.createdAt}>{formatDate(review.createdAt)}</time>
                  </div>
                  <div className="customer-review-stars" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <FiStar key={index} className={index < review.rating ? "filled" : ""} />
                    ))}
                    {review.verifiedPurchase && <span>Verified purchase</span>}
                  </div>
                  {review.title && <h3>{review.title}</h3>}
                  <p>{review.comment}</p>
                </article>
              ))}
            </div>
          ) : (
            <p className="customer-product-no-reviews">No approved reviews yet.</p>
          )}
        </section>

        {relatedProducts.length > 0 && (
          <section className="customer-related-products">
            <div className="customer-product-section-heading">
              <div>
                <h2>More in {product.category}</h2>
                <p>Other currently available products from this category.</p>
              </div>
              <Link to="/customer">View all</Link>
            </div>
            <div className="customer-related-grid">
              {relatedProducts.map((related) => {
                const hasPhoto =
                  related.hasProductPhoto && !failedRelatedImages.has(related._id);
                return (
                  <Link
                    className="customer-related-card"
                    key={related._id}
                    to={`/customer/products/${related._id}`}
                  >
                    <img
                      src={hasPhoto ? related.imageUrl : fallbackImage}
                      alt={hasPhoto
                        ? `${related.name} product photo`
                        : "Illustrative photo of medicine tablets; actual product may differ"}
                      loading="lazy"
                      onError={() => setFailedRelatedImages((current) => {
                        if (current.has(related._id)) return current;
                        return new Set(current).add(related._id);
                      })}
                    />
                    <span>{related.category}</span>
                    <strong>{related.name}</strong>
                    <small>{formatCurrency(related.sellingPrice)}</small>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};

export default CustomerProductDetail;
