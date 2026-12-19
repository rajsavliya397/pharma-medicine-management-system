import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowLeft, FiImage, FiInfo, FiSearch, FiX } from "react-icons/fi";

import VisualGuideIllustration from "../components/VisualGuideIllustration";
import { cosmeticGuideProducts, medicineGuideProducts } from "../data/visualGuideProducts";

const formatDemoPrice = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0
}).format(amount);

const CustomerVisualGuide = () => {
  const [activeType, setActiveType] = useState("medicines");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [openPhoto, setOpenPhoto] = useState(null);
  const products = activeType === "medicines" ? medicineGuideProducts : cosmeticGuideProducts;
  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category))].sort(),
    [products]
  );
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = category === "All categories" || product.category === category;
      const searchableText = [
        product.name,
        product.category
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [category, products, search]);

  const changeType = (type) => {
    setActiveType(type);
    setCategory("All categories");
    setSearch("");
    setOpenPhoto(null);
  };

  useEffect(() => {
    if (!openPhoto) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpenPhoto(null);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openPhoto]);

  return (
    <div className="customer-store customer-store-redesign visual-guide-page animate-page-enter motion-reduce:animate-none">
      <header className="visual-guide-header">
        <Link className="customer-store-brand" to="/customer" aria-label="Pharma Medicine Management System home">
          <span className="customer-store-logo">
            <img src="/pharma-medicine-logo.png" alt="" />
          </span>
          <span className="customer-brand-copy">
            <strong>Pharma Medicine</strong>
            <small>Product visual guide</small>
          </span>
        </Link>
        <Link className="visual-guide-back" to="/customer">
          <FiArrowLeft aria-hidden="true" />
          <span>Back to available products</span>
        </Link>
      </header>

      <main className="visual-guide-content">
        <div className="visual-guide-heading">
          <span className="visual-guide-eyebrow"><FiImage aria-hidden="true" /> PRODUCT REFERENCE</span>
          <h1>Medicine &amp; cosmetics visual guide</h1>
          <p>
            Browse medicine references and cosmetic product photos with descriptions,
            reference images, and sample cosmetic prices.
          </p>
        </div>

        <div className="visual-guide-disclaimer" role="note">
          <FiInfo aria-hidden="true" />
          <p>
            <strong>Reference guide only—not pharmacy inventory or proof of availability.</strong>
            {" "}Cosmetic prices are sample INR demo values, not verified or live retail prices. Confirm
            exact product, size, ingredients, and packaging with the seller. Medicine entries are
            generic references only; confirm product, strength, formulation, and prescription
            requirements with a pharmacist.
          </p>
        </div>

        <div className="visual-guide-controls">
          <div className="visual-guide-tabs" role="group" aria-label="Product type">
            <button
              type="button"
              aria-pressed={activeType === "medicines"}
              className={activeType === "medicines" ? "active" : ""}
              onClick={() => changeType("medicines")}
            >
              Medicines <span>{medicineGuideProducts.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={activeType === "cosmetics"}
              className={activeType === "cosmetics" ? "active" : ""}
              onClick={() => changeType("cosmetics")}
            >
              Cosmetics <span>{cosmeticGuideProducts.length}</span>
            </button>
          </div>

          <div className="visual-guide-filters">
            <div className="visual-guide-search">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search ${activeType}...`}
                aria-label={`Search ${activeType}`}
              />
              {search && (
                <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
                  <FiX aria-hidden="true" />
                </button>
              )}
            </div>
            <label className="visual-guide-category">
              <span>Category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option>All categories</option>
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="visual-guide-results" aria-live="polite">
          Showing <strong>{filteredProducts.length}</strong> of {products.length} {activeType}
        </div>

        {filteredProducts.length ? (
          <div className="visual-guide-grid">
            {filteredProducts.map((product) => (
              <article className="visual-guide-card" key={product.id}>
                <VisualGuideIllustration
                  product={product}
                  onOpenPhoto={setOpenPhoto}
                />
                <div className="visual-guide-card-content">
                  <span className="visual-guide-category-tag">{product.category}</span>
                  <h2>{product.name}</h2>
                  {product.kind === "medicine" ? (
                    <p className="visual-guide-product-detail">
                      <strong>Medicine reference</strong>
                      <span>{product.description}</span>
                    </p>
                  ) : (
                    <p className="visual-guide-product-detail">
                      <strong className="visual-guide-demo-price">
                        {formatDemoPrice(product.demoPrice)} <span>demo price</span>
                      </strong>
                      <span>{product.description}</span>
                    </p>
                  )}
                  <small className="visual-guide-illustration-label">
                    {product.imageUrl ? "User-provided reference photo · demo listing" : "Illustration only · not actual packaging"}
                  </small>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="visual-guide-empty">
            <FiSearch aria-hidden="true" />
            <h2>No matching products</h2>
            <p>Try another search or choose a different category.</p>
            <button type="button" onClick={() => {
              setSearch("");
              setCategory("All categories");
            }}>
              Clear filters
            </button>
          </div>
        )}

        <div className="visual-guide-footer">
          <Link className="customer-primary-button" to="/customer">
            <FiArrowLeft aria-hidden="true" />
            Browse currently available products
          </Link>
        </div>
      </main>
      {openPhoto && (
        <div
          className="visual-guide-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="visual-guide-modal-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpenPhoto(null);
          }}
        >
          <button
            type="button"
            className="visual-guide-modal-close"
            onClick={() => setOpenPhoto(null)}
            aria-label="Close full-size photo"
            autoFocus
          >
            <FiX aria-hidden="true" />
          </button>
          <div className="visual-guide-modal-content">
            <div className="visual-guide-modal-image-wrap">
              <img src={openPhoto.imageUrl} alt={`${openPhoto.name} full-size reference`} />
            </div>
            <div className="visual-guide-modal-details">
              <span>{openPhoto.category}</span>
              <h2 id="visual-guide-modal-title">{openPhoto.name}</h2>
              {openPhoto.kind === "cosmetic" ? (
                <>
                  <strong>{formatDemoPrice(openPhoto.demoPrice)} <small>demo price</small></strong>
                  <p>{openPhoto.description}</p>
                </>
              ) : (
                <>
                  <strong>Medicine reference</strong>
                  <p>{openPhoto.description}</p>
                  <p>Confirm strength, formulation, and prescription requirements with a pharmacist.</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerVisualGuide;
