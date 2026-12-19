import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiActivity,
  FiArrowRight,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClipboard,
  FiHeart,
  FiImage,
  FiLogOut,
  FiMinus,
  FiPackage,
  FiPhone,
  FiPlus,
  FiSearch,
  FiShield,
  FiShoppingCart,
  FiTrash2,
  FiUser,
  FiX
} from "react-icons/fi";

import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { formatCurrency } from "../utils/helpers";

const CATEGORY_COLOR_PALETTE = [
  "bg-teal-50 text-teal-700",
  "bg-sky-50 text-sky-700",
  "bg-amber-50 text-amber-700",
  "bg-violet-50 text-violet-700",
  "bg-emerald-50 text-emerald-700"
];

const CustomerHome = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const searchInputRef = useRef(null);
  const noticeTimeoutRef = useRef(null);

  const [medicines, setMedicines] = useState([]);
  const [availableFilters, setAvailableFilters] = useState({
    categories: [],
    brands: [],
    minPrice: 0,
    maxPrice: 0
  });
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [commerceError, setCommerceError] = useState("");
  const [commerceNotice, setCommerceNotice] = useState("");
  const [activeHomeSlide, setActiveHomeSlide] = useState(0);
  const [busyProductIds, setBusyProductIds] = useState(() => new Set());
  const [cartLoading, setCartLoading] = useState(true);
  const [failedPhotoIds, setFailedPhotoIds] = useState(() => new Set());
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [brand, setBrand] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [sort, setSort] = useState("name-asc");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeShoppingInfo, setActiveShoppingInfo] = useState("");

  useEffect(() => {
    let active = true;

    const loadMedicines = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await api.get("/customer/medicines", {
          params: {
            search: search.trim() || undefined,
            category: category === "All categories" ? undefined : category,
            brand: brand || undefined,
            minPrice: minPrice || undefined,
            maxPrice: maxPrice || undefined,
            minRating: minRating || undefined,
            sort,
            page,
            limit: 12
          }
        });
        if (active) {
          setMedicines(response.data.medicines);
          setAvailableFilters(response.data.filters);
          setPageCount(response.data.pages);
          setTotalProducts(response.data.total);
        }
      } catch (requestError) {
        if (active) {
          setMedicines([]);
          setTotalProducts(0);
          setPageCount(0);
          setError(
            requestError.response?.data?.message ||
              "Could not load medicines. Please try again."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const timer = window.setTimeout(loadMedicines, search ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [brand, category, maxPrice, minPrice, minRating, page, search, sort]);

  useEffect(() => {
    let active = true;

    Promise.all([
      api.get("/customer/cart"),
      api.get("/customer/wishlist")
    ])
      .then(([cartResponse, wishlistResponse]) => {
        if (!active) return;
        setCart(cartResponse.data.cart.items);
        setWishlist(wishlistResponse.data.wishlist);
      })
      .catch((requestError) => {
        if (active) {
          setCommerceError(
            requestError.response?.data?.message ||
              "Could not load your saved cart and wishlist."
          );
        }
      })
      .finally(() => {
        if (active) setCartLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => window.clearTimeout(noticeTimeoutRef.current), []);

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.reduce(
    (total, item) =>
      total + (item.isAvailable === false ? 0 : item.sellingPrice * item.quantity),
    0
  );
  const checkoutBlocked =
    cartLoading ||
    cart.length === 0 ||
    cart.some((item) => item.isAvailable === false);

  const setProductBusy = (medicineId, busy) => {
    setBusyProductIds((current) => {
      const next = new Set(current);
      if (busy) next.add(medicineId);
      else next.delete(medicineId);
      return next;
    });
  };

  const addToCart = async (medicine) => {
    setProductBusy(medicine._id, true);
    setCommerceError("");
    setCommerceNotice("");
    try {
      const response = await api.post("/customer/cart/items", {
        medicineId: medicine._id,
        quantity: 1
      });
      setCart(response.data.cart.items);
      setCommerceNotice(`${medicine.name} added to your cart.`);
      window.clearTimeout(noticeTimeoutRef.current);
      noticeTimeoutRef.current = window.setTimeout(() => setCommerceNotice(""), 4500);
    } catch (requestError) {
      setCommerceError(
        requestError.response?.data?.message || "Could not add this product to your cart."
      );
    } finally {
      setProductBusy(medicine._id, false);
    }
  };

  const changeCartQuantity = async (item, change) => {
    setProductBusy(item._id, true);
    setCommerceError("");
    setCommerceNotice("");
    try {
      if (item.quantity + change < 1) {
        const response = await api.delete(
          `/customer/cart/items/${item.cartMedicineId}`
        );
        setCart(response.data.cart.items);
      } else {
        const response = await api.patch(
          `/customer/cart/items/${item._id}`,
          { quantity: item.quantity + change }
        );
        setCart(response.data.cart.items);
      }
    } catch (requestError) {
      setCommerceError(
        requestError.response?.data?.message || "Could not update your cart."
      );
    } finally {
      setProductBusy(item._id, false);
    }
  };

  const removeCartItem = async (item) => {
    setProductBusy(item._id, true);
    setCommerceError("");
    setCommerceNotice("");
    try {
      const response = await api.delete(
        `/customer/cart/items/${item.cartMedicineId}`
      );
      setCart(response.data.cart.items);
    } catch (requestError) {
      setCommerceError(
        requestError.response?.data?.message || "Could not remove this cart item."
      );
    } finally {
      setProductBusy(item._id, false);
    }
  };

  const toggleWishlist = async (medicine) => {
    setProductBusy(medicine._id, true);
    setCommerceError("");
    setCommerceNotice("");
    const isSaved = wishlist.some((item) => item._id === medicine._id);
    try {
      const response = isSaved
        ? await api.delete(`/customer/wishlist/${medicine._id}`)
        : await api.post(`/customer/wishlist/${medicine._id}`);
      setWishlist(response.data.wishlist);
    } catch (requestError) {
      setCommerceError(
        requestError.response?.data?.message || "Could not update your wishlist."
      );
    } finally {
      setProductBusy(medicine._id, false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const scrollToCatalog = () => {
    document.getElementById("customer-catalog")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  const focusSearch = () => {
    scrollToCatalog();
    searchInputRef.current?.focus({ preventScroll: true });
  };

  const homeSlides = [
    {
      eyebrow: "CARE, MADE SIMPLE",
      title: "Everyday essentials, all in one place.",
      description: "Browse current pharmacy availability and clear product information.",
      action: "Shop available products",
      onAction: scrollToCatalog
    },
    {
      eyebrow: "PERSONAL CARE",
      title: "Find skincare and cosmetics.",
      description: "Explore personal-care products currently listed by your pharmacy.",
      action: "Browse cosmetics",
      onAction: () => {
        setCategory("Cosmetics");
        setPage(1);
        scrollToCatalog();
      }
    },
    {
      eyebrow: "YOUR PHARMA MEDICINE ACCOUNT",
      title: "Keep track of your orders.",
      description: "Review order status, delivery updates, and your purchase history.",
      action: "View your orders",
      onAction: () => navigate("/customer/orders")
    },
    {
      eyebrow: "MEDICINE VISUAL GUIDE",
      title: "Recognize medicines with reference photos.",
      description: "Browse medicine and cosmetic reference photos before confirming details with the pharmacy.",
      action: "Open visual guide",
      onAction: () => navigate("/customer/visual-guide")
    }
  ];
  const currentHomeSlide = homeSlides[activeHomeSlide];

  return (
    <div className="customer-store customer-store-redesign animate-page-enter motion-reduce:animate-none">
      <div className="customer-topline">
        <div className="customer-shell customer-topline-inner">
          <span>Pharma Medicine Management System</span>
          <span>Browse what’s currently available at your pharmacy</span>
        </div>
      </div>

      <header className="customer-header">
        <div className="customer-shell customer-header-main">
          <Link className="customer-store-brand" to="/customer" aria-label="Pharma Medicine Management System home">
            <span className="customer-store-logo">
              <img src="/pharma-medicine-logo.png" alt="" />
            </span>
            <span className="customer-brand-copy">
              <strong>Pharma Medicine</strong>
              <small>Health essentials, made simple</small>
            </span>
          </Link>

          <div className="customer-search customer-header-search">
            <FiSearch aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              placeholder="Search medicines, ingredients or brands"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              aria-label="Search medicines, ingredients or brands"
            />
            {search && (
              <button
                type="button"
                className="customer-search-clear"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                <FiX />
              </button>
            )}
          </div>

          <div className="customer-header-actions">
            <Link
              className="customer-account customer-profile-account-link"
              to="/profile"
              aria-label="View profile and saved addresses"
            >
              <span className="customer-account-icon">
                {user?.name ? user.name.charAt(0).toUpperCase() : <FiUser />}
              </span>
              <span className="customer-account-copy">
                <small>Welcome</small>
                <strong>{user?.name || "Customer"}</strong>
              </span>
            </Link>
            <Link
              className="customer-orders-link"
              to="/customer/orders"
              aria-label="View order history"
            >
              <FiClipboard />
              <span>Orders</span>
            </Link>
            <Link
              className="customer-wishlist-link"
              to="/customer/wishlist"
              aria-label={`Wishlist with ${wishlist.length} products`}
            >
              <FiHeart />
              <span>Wishlist</span>
              <b>{wishlist.length}</b>
            </Link>
            <a
              className="customer-cart-link"
              href="#customer-cart"
              aria-label={`Cart with ${cartCount} items`}
            >
              <span className="customer-cart-icon">
                <FiShoppingCart />
                <b>{cartCount}</b>
              </span>
              <span>Your cart</span>
            </a>
            <button className="customer-logout" onClick={handleLogout} aria-label="Sign out">
              <FiLogOut />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        <nav className="customer-category-nav" aria-label="Product categories">
          <div className="customer-shell customer-category-nav-inner">
            {["All categories", ...availableFilters.categories].map((item) => (
              <button
                key={item}
                type="button"
                className={`customer-nav-category${category === item ? " active" : ""}`}
                onClick={() => {
                  setCategory(item);
                  setPage(1);
                  scrollToCatalog();
                }}
              >
                {item}
              </button>
            ))}
            <Link className="customer-nav-guide" to="/customer/visual-guide">
              <FiImage aria-hidden="true" />
              Medicine &amp; cosmetics guide
            </Link>
            <button
              type="button"
              className="customer-nav-assurance"
              onClick={() => setActiveShoppingInfo("catalog")}
              aria-expanded={activeShoppingInfo === "catalog"}
            >
              <FiShield />
              Pharmacy-managed catalog
            </button>
          </div>
        </nav>
      </header>

      <main className="customer-store-main">
        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(270px,0.8fr)]" aria-label="Featured pharmacy information">
          <div
            className="customer-home-hero relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl p-6 text-white shadow-lg sm:min-h-[326px] sm:p-10"
            role="region"
            aria-roledescription="carousel"
            aria-label="Pharma Medicine Management System highlights"
          >
            <div className="pointer-events-none absolute -right-14 -top-20 h-72 w-72 rounded-full border border-white/10" aria-hidden="true" />
            <div className="pointer-events-none absolute right-8 top-10 h-48 w-48 rounded-full border border-white/10 bg-white/5" aria-hidden="true" />
            <div className="relative z-10 max-w-2xl" aria-live="polite">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold tracking-[1.2px] text-teal-50">
                <FiHeart aria-hidden="true" />
                {currentHomeSlide.eyebrow}
              </span>
              <h1 className="mt-5 max-w-xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[42px]">
                {currentHomeSlide.title}
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-teal-50/90 sm:text-base">
                {currentHomeSlide.description}
              </p>
              <button
                type="button"
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-teal-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                onClick={currentHomeSlide.onAction}
              >
                {currentHomeSlide.action}
                <FiArrowRight aria-hidden="true" />
              </button>
            </div>
            <div className="relative z-10 mt-7 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2" aria-label={`Slide ${activeHomeSlide + 1} of ${homeSlides.length}`}>
                {homeSlides.map((slide, index) => (
                  <button
                    key={slide.eyebrow}
                    type="button"
                    className={`h-2.5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      activeHomeSlide === index ? "w-8 bg-white" : "w-2.5 bg-white/45 hover:bg-white/75"
                    }`}
                    onClick={() => setActiveHomeSlide(index)}
                    aria-label={`Show highlight ${index + 1}: ${slide.eyebrow}`}
                    aria-pressed={activeHomeSlide === index}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/30 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  onClick={() => setActiveHomeSlide((index) => (index - 1 + homeSlides.length) % homeSlides.length)}
                  aria-label="Previous highlight"
                >
                  <FiChevronLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/30 bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  onClick={() => setActiveHomeSlide((index) => (index + 1) % homeSlides.length)}
                  aria-label="Next highlight"
                >
                  <FiChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <aside className="flex min-h-[260px] flex-col overflow-hidden rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50 via-white to-orange-50 shadow-sm sm:min-h-[300px] lg:min-h-[326px]">
            <div className="flex items-center justify-between gap-3 px-5 pt-5">
              <div>
                <span className="text-[10px] font-bold tracking-[1px] text-rose-700">PERSONAL CARE</span>
                <h2 className="mt-1 text-lg font-bold text-slate-800">Browse cosmetics</h2>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-rose-600 shadow-sm">
                <FiActivity aria-hidden="true" />
              </span>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center px-5 py-2">
              <img
                className="h-36 w-full object-contain sm:h-40"
                src="/medicine-images/cosmetics/cerave-moisturizing-cream.webp"
                alt="Moisturizing cream product reference"
                loading="lazy"
              />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-rose-100 bg-white/75 px-5 py-3">
              <p className="m-0 text-xs leading-5 text-slate-600">See cosmetic items currently in your pharmacy catalog.</p>
              <button
                type="button"
                className="shrink-0 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                onClick={() => {
                  setCategory("Cosmetics");
                  setPage(1);
                  scrollToCatalog();
                }}
              >
                Browse
              </button>
            </div>
          </aside>
        </section>

        <section className="mt-10" aria-labelledby="customer-home-stats-heading">
          <h2
            id="customer-home-stats-heading"
            className="mb-5 text-center text-2xl font-bold tracking-tight text-slate-900"
          >
            Your pharmacy at a glance
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <article className="flex min-h-[140px] items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <strong className="block text-4xl font-extrabold tracking-tight text-slate-900">
                  {loading ? "…" : totalProducts.toLocaleString()}
                </strong>
                <span className="mt-2 block text-base text-slate-700">Products found</span>
              </div>
              <FiPackage className="shrink-0 text-4xl text-emerald-700" aria-hidden="true" />
            </article>
            <article className="flex min-h-[140px] items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <strong className="block text-4xl font-extrabold tracking-tight text-slate-900">
                  {cartLoading ? "…" : cartCount.toLocaleString()}
                </strong>
                <span className="mt-2 block text-base text-slate-700">Items in your cart</span>
              </div>
              <FiShoppingCart className="shrink-0 text-4xl text-sky-700" aria-hidden="true" />
            </article>
            <article className="flex min-h-[140px] items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <strong className="block text-4xl font-extrabold tracking-tight text-slate-900">
                  {loading ? "…" : availableFilters.categories.length.toLocaleString()}
                </strong>
                <span className="mt-2 block text-base text-slate-700">Product categories</span>
              </div>
              <FiActivity className="shrink-0 text-4xl text-rose-600" aria-hidden="true" />
            </article>
          </div>
        </section>

        <section
          className="mt-[18px] grid grid-cols-1 overflow-hidden rounded-[13px] border border-slate-200 bg-white px-2 py-3 shadow-sm sm:grid-cols-3 sm:py-4"
          aria-label="Shopping information"
        >
          <button
            type="button"
            className="flex min-h-12 items-center gap-3 px-3 py-2 text-left sm:px-4"
            onClick={() => setActiveShoppingInfo("stock")}
            aria-expanded={activeShoppingInfo === "stock"}
          >
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-pharma-50 text-[17px] text-pharma-700"><FiPackage /></span>
            <div className="min-w-0">
              <strong className="block text-[11px] text-slate-700">In-stock catalog</strong>
              <small className="mt-1 block text-[10px] text-slate-500">Browse items marked available now</small>
            </div>
          </button>
          <button
            type="button"
            className="flex min-h-12 items-center gap-3 border-slate-100 px-3 py-2 text-left sm:border-l sm:px-4"
            onClick={() => setActiveShoppingInfo("information")}
            aria-expanded={activeShoppingInfo === "information"}
          >
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-pharma-50 text-[17px] text-pharma-700"><FiActivity /></span>
            <div className="min-w-0">
              <strong className="block text-[11px] text-slate-700">Product information</strong>
              <small className="mt-1 block text-[10px] text-slate-500">See ingredients and manufacturer details</small>
            </div>
          </button>
          <button
            type="button"
            className="flex min-h-12 items-center gap-3 border-slate-100 px-3 py-2 text-left sm:border-l sm:px-4"
            onClick={() => setActiveShoppingInfo("prescription")}
            aria-expanded={activeShoppingInfo === "prescription"}
          >
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-pharma-50 text-[17px] text-pharma-700"><FiShield /></span>
            <div className="min-w-0">
              <strong className="block text-[11px] text-slate-700">Prescription notes</strong>
              <small className="mt-1 block text-[10px] text-slate-500">Requirements are shown when applicable</small>
            </div>
          </button>
        </section>
        <div className="fixed bottom-5 right-5 z-50 max-[480px]:bottom-4 max-[480px]:right-3">
          <a
            href="tel:02615678"
            className="flex min-h-[76px] w-[210px] items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-slate-800 shadow-lg transition hover:border-teal-300 hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            aria-label="Call customer support at 02615678"
          >
            <FiPhone className="text-xl text-teal-700" aria-hidden="true" />
            <span>
              <strong className="block text-sm font-bold">Need Help?</strong>
              <small className="mt-1 block text-xs text-slate-500">Call 02615678</small>
            </span>
          </a>
        </div>
        {activeShoppingInfo && (
          <div className="customer-shopping-info-panel" role="region" aria-live="polite">
            <div>
              <strong>
                {activeShoppingInfo === "stock" && "Only currently available items are shown"}
                {activeShoppingInfo === "information" && "Product details and reference guide"}
                {activeShoppingInfo === "prescription" && "Prescription guidance"}
                {activeShoppingInfo === "catalog" && "Pharmacy-managed catalog"}
              </strong>
              <p>
                {activeShoppingInfo === "stock" && "Choose a product to view its photo, price, stock quantity, rating, and full description."}
                {activeShoppingInfo === "information" && "Open a product for its generic name, manufacturer, description, safety notes, and approved customer reviews."}
                {activeShoppingInfo === "prescription" && "Items marked Prescription require pharmacist or prescription guidance before purchase. Follow the product label and consult your pharmacist."}
                {activeShoppingInfo === "catalog" && "This catalog is maintained by the pharmacy team. Availability, prices, stock levels, images, descriptions, and prescription labels should be verified before purchase."}
              </p>
            </div>
            {activeShoppingInfo === "stock" && (
              <button type="button" onClick={() => {
                setCategory("All categories");
                setPage(1);
                scrollToCatalog();
              }}>
                Browse in-stock products
                <FiArrowRight aria-hidden="true" />
              </button>
            )}
            {activeShoppingInfo === "information" && (
              <button type="button" onClick={() => navigate("/customer/visual-guide")}>
                Open visual guide
                <FiArrowRight aria-hidden="true" />
              </button>
            )}
            {activeShoppingInfo === "prescription" && (
              <button type="button" onClick={() => scrollToCatalog()}>
                View product catalog
                <FiArrowRight aria-hidden="true" />
              </button>
            )}
            {activeShoppingInfo === "catalog" && (
              <button type="button" onClick={() => scrollToCatalog()}>
                Review managed catalog
                <FiArrowRight aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="customer-shopping-info-close"
              onClick={() => setActiveShoppingInfo("")}
              aria-label="Close information"
            >
              <FiX aria-hidden="true" />
            </button>
          </div>
        )}

        {availableFilters.categories.length > 0 && (
          <section className="mt-8" aria-labelledby="customer-category-heading">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="customer-section-kicker">EXPLORE THE PHARMACY</span>
                <h2 id="customer-category-heading" className="mt-1 text-xl font-bold text-slate-800">
                  Shop by category
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Browse product departments available in your pharmacy.
                </p>
              </div>
              <button
                type="button"
                className="text-sm font-semibold text-teal-800 hover:text-teal-950"
                onClick={() => {
                  setCategory("All categories");
                  setPage(1);
                  scrollToCatalog();
                }}
              >
                View all products
                <FiArrowRight className="ml-1 inline" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {availableFilters.categories.map((item, index) => {
                const isCosmetics = item.toLowerCase().includes("cosmetic");
                return (
                  <button
                    key={item}
                    type="button"
                    className="group flex min-h-24 items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    onClick={() => {
                      setCategory(item);
                      setPage(1);
                      scrollToCatalog();
                    }}
                  >
                    <span
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
                        isCosmetics
                          ? "bg-rose-50 text-rose-700"
                          : CATEGORY_COLOR_PALETTE[index % CATEGORY_COLOR_PALETTE.length]
                      }`}
                      aria-hidden="true"
                    >
                      {isCosmetics ? <FiActivity /> : <FiPackage />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-sm font-semibold text-slate-800">
                        {item}
                      </strong>
                      <small className="mt-1 block text-xs text-slate-500">Explore products</small>
                    </span>
                    <FiArrowRight
                      className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <div className="customer-store-layout mt-9 grid grid-cols-1 items-start gap-6 min-[801px]:grid-cols-[minmax(0,1fr)_280px]">
          <section className="customer-catalog" id="customer-catalog">
            <div className="customer-catalog-heading">
              <div>
                <span className="customer-section-kicker">EXPLORE THE RANGE</span>
                <h2>Shop the pharmacy</h2>
                <p>
                  {totalProducts}{" "}
                  {totalProducts === 1 ? "item" : "items"} available
                  {category !== "All categories" ? ` in ${category}` : ""}
                </p>
              </div>
              <button className="customer-catalog-search-button" onClick={focusSearch}>
                <FiSearch />
                Search catalog
              </button>
            </div>

            <div className="customer-catalog-filters">
              <span>
                {search ? `Search results for “${search}”` : "Showing current pharmacy availability"}
              </span>
              {(category !== "All categories" || brand || minPrice || maxPrice || minRating) && (
                <button
                  onClick={() => {
                    setCategory("All categories");
                    setBrand("");
                    setMinPrice("");
                    setMaxPrice("");
                    setMinRating("");
                    setPage(1);
                  }}
                >
                  Clear filters
                  <FiX />
                </button>
              )}
            </div>

            <div className="customer-product-filters" aria-label="Filter and sort products">
              <label>
                <span>Brand</span>
                <select
                  value={brand}
                  onChange={(event) => {
                    setBrand(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All brands</option>
                  {availableFilters.brands.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Min price</span>
                <input
                  type="number"
                  min="0"
                  placeholder="₹"
                  value={minPrice}
                  onChange={(event) => {
                    setMinPrice(event.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label>
                <span>Max price</span>
                <input
                  type="number"
                  min="0"
                  placeholder="₹"
                  value={maxPrice}
                  onChange={(event) => {
                    setMaxPrice(event.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label>
                <span>Rating</span>
                <select
                  value={minRating}
                  onChange={(event) => {
                    setMinRating(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Any rating</option>
                  <option value="4">4★ & above</option>
                  <option value="3">3★ & above</option>
                  <option value="2">2★ & above</option>
                </select>
              </label>
              <label>
                <span>Sort by</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="name-asc">Name: A to Z</option>
                  <option value="name-desc">Name: Z to A</option>
                  <option value="price-asc">Price: Low to high</option>
                  <option value="price-desc">Price: High to low</option>
                  <option value="rating-desc">Top rated</option>
                </select>
              </label>
            </div>

            {commerceNotice && (
              <div
                className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-sm"
                role="status"
                aria-live="polite"
              >
                <span className="flex items-center gap-2">
                  <FiCheckCircle aria-hidden="true" />
                  {commerceNotice}
                </span>
                <button
                  type="button"
                  className="shrink-0 rounded-md px-2 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
                  onClick={() => document.getElementById("customer-cart")?.scrollIntoView({ behavior: "smooth" })}
                >
                  View cart
                </button>
                <button
                  type="button"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-emerald-800 hover:bg-emerald-100"
                  onClick={() => {
                    window.clearTimeout(noticeTimeoutRef.current);
                    setCommerceNotice("");
                  }}
                  aria-label="Dismiss confirmation"
                >
                  <FiX aria-hidden="true" />
                </button>
              </div>
            )}

            {error && <div className="alert alert-danger" role="alert">{error}</div>}

            {loading ? (
              <div className="customer-catalog-message">Loading available products...</div>
            ) : medicines.length === 0 ? (
              <div className="customer-catalog-message">
                {!search &&
                category === "All categories" &&
                !brand &&
                !minPrice &&
                !maxPrice &&
                !minRating &&
                availableFilters.categories.length === 0
                  ? "There are no available medicines right now."
                  : "No products match your search. Try another name or ingredient."}
              </div>
            ) : (
              <div className="customer-product-grid">
                {medicines.map((medicine) => {
                  const hasProductPhoto =
                    medicine.hasProductPhoto && !failedPhotoIds.has(medicine._id);
                  const isWishlisted = wishlist.some(
                    (item) => item._id === medicine._id
                  );
                  return (
                    <article className="customer-product-card" key={medicine._id}>
                      <div className="customer-product-photo-frame">
                        <Link
                          className="customer-product-photo-link"
                          to={`/customer/products/${medicine._id}`}
                          aria-label={`Open ${medicine.name} product details`}
                        >
                          <img
                            className="customer-product-photo"
                            src={hasProductPhoto
                              ? medicine.imageUrl
                              : "/medicine-images/tablets.jpg"}
                            alt={hasProductPhoto
                              ? `${medicine.name} product photo`
                              : "Illustrative photo of medicine tablets; actual product may differ"}
                            loading="lazy"
                            onError={() => setFailedPhotoIds((current) => {
                              if (current.has(medicine._id)) return current;
                              return new Set(current).add(medicine._id);
                            })}
                          />
                        </Link>
                        <button
                          type="button"
                          className={`customer-wishlist-toggle${isWishlisted ? " active" : ""}`}
                          onClick={() => toggleWishlist(medicine)}
                          disabled={busyProductIds.has(medicine._id)}
                          aria-label={isWishlisted
                            ? `Remove ${medicine.name} from wishlist`
                            : `Save ${medicine.name} to wishlist`}
                          aria-pressed={isWishlisted}
                        >
                          <FiHeart />
                        </button>
                        {!hasProductPhoto && (
                          <span className="customer-product-image-note">Illustrative photo</span>
                        )}
                        {medicine.prescriptionRequired && (
                          <span className="customer-product-prescription-tag">Prescription</span>
                        )}
                      </div>
                      <div className="customer-product-details">
                        <span className="customer-product-category">{medicine.category}</span>
                        <h3>
                          <Link to={`/customer/products/${medicine._id}`}>{medicine.name}</Link>
                        </h3>
                        {medicine.genericName && (
                          <p className="customer-product-generic">{medicine.genericName}</p>
                        )}
                        {medicine.manufacturer && (
                          <p className="customer-product-manufacturer">{medicine.manufacturer}</p>
                        )}
                        <div className="customer-product-rating">
                          <span aria-label={`${medicine.averageRating.toFixed(1)} out of 5 stars`}>
                            {"★".repeat(Math.round(medicine.averageRating))}
                            {"☆".repeat(5 - Math.round(medicine.averageRating))}
                          </span>
                          <small>
                            {medicine.reviewCount
                              ? `${medicine.averageRating.toFixed(1)} (${medicine.reviewCount})`
                              : "No reviews"}
                          </small>
                        </div>
                        <div className="customer-product-bottom">
                          <div>
                            <small>Price</small>
                            <strong>{formatCurrency(medicine.sellingPrice)}</strong>
                          </div>
                          <button
                            className="customer-add-button"
                            onClick={() => addToCart(medicine)}
                            disabled={busyProductIds.has(medicine._id)}
                            aria-label={`Add ${medicine.name} to cart`}
                          >
                            {busyProductIds.has(medicine._id) ? "Saving..." : <><FiPlus /> Add</>}
                          </button>
                        </div>
                        <Link className="customer-product-detail-link" to={`/customer/products/${medicine._id}`}>
                          View product details
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            {!loading && pageCount > 1 && (
              <nav className="customer-pagination" aria-label="Product pages">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </button>
                <span>Page {page} of {pageCount}</span>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                  disabled={page >= pageCount}
                >
                  Next
                </button>
              </nav>
            )}
          </section>

          <aside className="customer-cart" id="customer-cart">
            <div className="customer-cart-heading">
              <div>
                <span className="customer-section-kicker">YOUR SELECTION</span>
                <h2><FiShoppingCart /> Your cart</h2>
              </div>
              <span className="customer-cart-count">{cartCount}</span>
            </div>

            {cart.length === 0 ? (
              <div className="customer-cart-empty">
                <span className="customer-cart-empty-icon"><FiShoppingCart /></span>
                <strong>{cartLoading ? "Loading your cart..." : "Your cart is waiting"}</strong>
                {!cartLoading && <p>Add products from the catalog to save them here.</p>}
              </div>
            ) : (
              <>
                <div className="customer-cart-items">
                  {cart.map((item) => (
                    <div className="customer-cart-item" key={item._id}>
                      <div className="customer-cart-item-info">
                        <strong>{item.name}</strong>
                        <small>{formatCurrency(item.sellingPrice)} each</small>
                        {item.isAvailable === false && (
                          <small className="customer-cart-unavailable">Unavailable — remove this item</small>
                        )}
                      </div>
                      <div className="customer-cart-item-controls">
                        <button
                          aria-label={`Remove one ${item.name}`}
                          onClick={() => changeCartQuantity(item, -1)}
                          disabled={busyProductIds.has(item._id) || item.isAvailable === false}
                        >
                          <FiMinus />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          aria-label={`Add one ${item.name}`}
                          onClick={() => changeCartQuantity(item, 1)}
                          disabled={
                            busyProductIds.has(item._id) ||
                            item.isAvailable === false ||
                            item.quantity >= item.maxQuantity
                          }
                        >
                          <FiPlus />
                        </button>
                        <button
                          className="customer-cart-remove"
                          aria-label={`Remove ${item.name} from cart`}
                          onClick={() => removeCartItem(item)}
                          disabled={busyProductIds.has(item._id)}
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="customer-cart-total">
                  <span>Available items total</span>
                  <strong>{formatCurrency(cartTotal)}</strong>
                </div>
                <p className="customer-cart-note">
                  Your cart is saved to your account. Prices and stock are checked again at checkout.
                </p>
                <button
                  type="button"
                  className="customer-checkout-button"
                  onClick={() => navigate("/customer/checkout")}
                  disabled={checkoutBlocked}
                >
                  {cart.some((item) => item.isAvailable === false)
                    ? "Remove unavailable items to continue"
                    : "Proceed to checkout"}
                </button>
              </>
            )}
            {commerceError && (
              <div className="alert alert-danger mt-3 mb-0 py-2" role="alert">
                {commerceError}
              </div>
            )}
          </aside>
        </div>
      </main>

      <footer className="customer-footer">
        <div className="customer-shell">
          <Link className="customer-footer-brand" to="/customer">
            <img src="/pharma-medicine-logo.png" alt="" />
            <span>Pharma Medicine Management System</span>
          </Link>
          <p>For medicine-specific advice, please speak with your pharmacist.</p>
          <button className="customer-footer-signout" onClick={handleLogout}>
            <FiLogOut />
            Sign out
          </button>
        </div>
      </footer>
    </div>
  );
};

export default CustomerHome;
