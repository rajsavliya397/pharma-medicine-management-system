import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";

import {
  FiHome,
  FiPackage,
  FiTruck,
  FiShoppingCart,
  FiLogOut,
  FiMenu,
  FiX,
  FiActivity,
  FiClipboard,
  FiGrid,
  FiTag,
  FiStar,
  FiUsers
} from "react-icons/fi";

import { useAuth } from "../context/AuthContext";

const menuItems = [
  {
    title: "Dashboard",
    path: "/admin",
    icon: FiHome
  },
  {
    title: "Medicines",
    path: "/admin/medicines",
    icon: FiPackage
  },
  {
    title: "Suppliers",
    path: "/admin/suppliers",
    icon: FiTruck
  },
  {
    title: "Sales & Billing",
    path: "/admin/sales",
    icon: FiShoppingCart
  },
  { title: "Online Orders", path: "/admin/orders", icon: FiClipboard },
  { title: "Categories", path: "/admin/categories", icon: FiGrid, roles: ["admin"] },
  { title: "Coupons", path: "/admin/coupons", icon: FiTag, roles: ["admin"] },
  { title: "Reviews", path: "/admin/reviews", icon: FiStar, roles: ["admin"] },
  { title: "Users", path: "/admin/users", icon: FiUsers, roles: ["admin"] }
];

const MainLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-800">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-[100] flex w-[250px] flex-col border-r border-slate-200 bg-white px-4 py-[22px] shadow-xl transition-transform duration-200 lg:translate-x-0 lg:shadow-none ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 px-1 pb-7 pt-2">
          <img
            className="h-[42px] w-[42px] shrink-0 rounded-xl object-contain"
            src="/pharma-medicine-logo.png"
            alt="Pharma Medicine logo"
          />

          <div className="min-w-0">
            <h5 className="m-0 text-base font-bold text-slate-800">Pharma Medicine</h5>
            <small className="text-xs text-slate-500">Management System</small>
          </div>

          <button
            className="ml-auto grid h-8 w-8 place-items-center rounded-lg border-0 bg-transparent text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <FiX />
          </button>
        </div>

        <div className="mb-2 mt-1 px-2.5 text-[11px] font-bold tracking-[1px] text-slate-400">MAIN MENU</div>

        <nav className="flex flex-col gap-1">
          {menuItems
            .filter((item) => !item.roles || item.roles.includes(user?.role))
            .map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm no-underline transition-colors ${
                    isActive
                      ? "bg-pharma-50 font-semibold text-pharma-700"
                      : "text-slate-500 hover:bg-slate-100 hover:text-pharma-700"
                  }`
                }
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="shrink-0 text-[19px]" />
                <span>{item.title}</span>
              </NavLink>
            );
            })}
        </nav>

        <div className="mt-auto">
          <div className="flex items-center gap-2.5 border-t border-slate-200 px-1 py-3">
            <div className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-pharma-50 font-bold text-pharma-700">
              {user?.name?.charAt(0).toUpperCase()}
            </div>

            <div className="flex min-w-0 flex-col">
              <strong className="truncate text-[13px]">{user?.name}</strong>
              <small className="capitalize text-slate-500">{user?.role}</small>
            </div>
          </div>

          <button
            className="flex w-full items-center gap-2.5 rounded-lg border-0 bg-transparent p-2.5 text-sm text-slate-500 hover:bg-red-50 hover:text-red-600"
            onClick={handleLogout}
          >
            <FiLogOut />
            Logout
          </button>
        </div>
      </aside>

      <main className="min-h-screen min-w-0 flex-1 lg:ml-[250px]">
        <header className="flex h-[75px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
          <button
            className="grid h-9 w-9 place-items-center rounded-lg border-0 bg-transparent text-xl text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <FiMenu />
          </button>

          <div className="min-w-0">
            <h6 className="m-0 text-sm font-bold text-slate-800">Pharmacy Management</h6>
            <small className="text-xs text-slate-500">Inventory &amp; Sales Management</small>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="h-[9px] w-[9px] rounded-full bg-green-500"></span>
            <span className="hidden max-w-36 truncate sm:inline">{user?.name}</span>
          </div>
        </header>

        <div className="animate-page-enter-fast p-4 motion-reduce:animate-none sm:p-7">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default MainLayout;