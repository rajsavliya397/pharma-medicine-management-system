import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import MainLayout from "./layouts/MainLayout";

const Login = lazy(() => import("./pages/Login"));
const Medicines = lazy(() => import("./pages/Medicines"));
const Suppliers = lazy(() => import("./pages/Suppliers"));
const Sales = lazy(() => import("./pages/Sales"));
const Register = lazy(() => import("./pages/Register"));
const CustomerHome = lazy(() => import("./pages/CustomerHome"));
const CustomerVisualGuide = lazy(() => import("./pages/CustomerVisualGuide"));
const CustomerProfile = lazy(() => import("./pages/CustomerProfile"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const CustomerProductDetail = lazy(() => import("./pages/CustomerProductDetail"));
const CustomerWishlist = lazy(() => import("./pages/CustomerWishlist"));
const CustomerOrders = lazy(() => import("./pages/CustomerOrders"));
const CustomerCheckout = lazy(() => import("./pages/CustomerCheckout"));
const CustomerOrderConfirmation = lazy(() => import("./pages/CustomerOrderConfirmation"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminOrders = lazy(() => import("./pages/AdminOrders"));
const AdminCategories = lazy(() => import("./pages/AdminCategories"));
const AdminCoupons = lazy(() => import("./pages/AdminCoupons"));
const AdminReviews = lazy(() => import("./pages/AdminReviews"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<div className="loading-screen" role="status">Loading page...</div>}>
          <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/customer"
            element={
              <ProtectedRoute roles={["customer"]}>
                <CustomerHome />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/visual-guide"
            element={
              <ProtectedRoute roles={["customer"]}>
                <CustomerVisualGuide />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/products/:id"
            element={
              <ProtectedRoute roles={["customer"]}>
                <CustomerProductDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/wishlist"
            element={
              <ProtectedRoute roles={["customer"]}>
                <CustomerWishlist />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/orders"
            element={
              <ProtectedRoute roles={["customer"]}>
                <CustomerOrders />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/checkout"
            element={
              <Suspense fallback={<div className="customer-catalog-message" role="status">Loading checkout...</div>}>
                <ProtectedRoute roles={["customer"]}>
                  <CustomerCheckout />
                </ProtectedRoute>
              </Suspense>
            }
          />
          <Route
            path="/customer/orders/:orderId/confirmation"
            element={
              <Suspense fallback={<div className="customer-catalog-message" role="status">Loading order...</div>}>
                <ProtectedRoute roles={["customer"]}>
                  <CustomerOrderConfirmation />
                </ProtectedRoute>
              </Suspense>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute roles={["customer"]}>
                <CustomerProfile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin", "pharmacist", "staff"]}>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route
              index
              element={
                <Suspense fallback={<div className="customer-catalog-message" role="status">Loading dashboard...</div>}>
                  <Dashboard />
                </Suspense>
              }
            />
            <Route path="medicines" element={<Medicines />} />
            <Route path="suppliers" element={<Suppliers />} />
            <Route path="sales" element={<Sales />} />
            <Route
              path="orders"
              element={
                <Suspense fallback={<div className="loading-screen" role="status">Loading orders...</div>}>
                  <AdminOrders />
                </Suspense>
              }
            />
            <Route
              path="categories"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Suspense fallback={<div className="loading-screen" role="status">Loading categories...</div>}>
                    <AdminCategories />
                  </Suspense>
                </ProtectedRoute>
              }
            />
            <Route
              path="coupons"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Suspense fallback={<div className="loading-screen" role="status">Loading coupons...</div>}>
                    <AdminCoupons />
                  </Suspense>
                </ProtectedRoute>
              }
            />
            <Route
              path="reviews"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Suspense fallback={<div className="loading-screen" role="status">Loading reviews...</div>}>
                    <AdminReviews />
                  </Suspense>
                </ProtectedRoute>
              }
            />
            <Route
              path="users"
              element={
                <ProtectedRoute roles={["admin"]}>
                  <Suspense fallback={<div className="loading-screen" role="status">Loading users...</div>}>
                    <AdminUsers />
                  </Suspense>
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="/" element={<Navigate to="/admin" replace />} />
          <Route path="/medicines" element={<Navigate to="/admin/medicines" replace />} />
          <Route path="/suppliers" element={<Navigate to="/admin/suppliers" replace />} />
          <Route path="/sales" element={<Navigate to="/admin/sales" replace />} />
          <Route path="/orders" element={<Navigate to="/admin/orders" replace />} />
          <Route path="/categories" element={<Navigate to="/admin/categories" replace />} />
          <Route path="/coupons" element={<Navigate to="/admin/coupons" replace />} />
          <Route path="/reviews" element={<Navigate to="/admin/reviews" replace />} />
          <Route path="/users" element={<Navigate to="/admin/users" replace />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;