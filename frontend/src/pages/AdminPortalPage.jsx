import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  LogOut,
  ReceiptText,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import AdminAnalyticsDashboard from "../components/admin/AdminAnalyticsDashboard";
import CashierWorkspace from "../components/admin/CashierWorkspace";
import MenuManagementPanel from "../components/admin/MenuManagementPanel";
import StaffPinGate from "../components/admin/StaffPinGate";

const STAFF_AUTH_STORAGE_KEY = "kalaseduh_staff_auth";

function readStoredAuth() {
  try {
    const raw = sessionStorage.getItem(STAFF_AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.pin && (parsed?.role === "admin" || parsed?.role === "cashier")) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function AdminPortalPage({ onNavigate }) {
  const [auth, setAuth] = useState(() => readStoredAuth());
  const [activeTab, setActiveTab] = useState(() =>
    auth?.role === "admin" ? "analytics" : "cashier"
  );
  const [productsRefreshKey, setProductsRefreshKey] = useState(0);

  useEffect(() => {
    if (!auth) return;
    if (auth.role === "cashier") {
      setActiveTab("cashier");
    }
  }, [auth]);

  const handleAuthenticated = (nextAuth) => {
    sessionStorage.setItem(STAFF_AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
    setAuth(nextAuth);
    setActiveTab(nextAuth.role === "admin" ? "analytics" : "cashier");
  };

  const handleLogout = () => {
    sessionStorage.removeItem(STAFF_AUTH_STORAGE_KEY);
    setAuth(null);
  };

  if (!auth) {
    return (
      <StaffPinGate
        onAuthenticated={handleAuthenticated}
        onNavigate={onNavigate}
      />
    );
  }

  const isAdmin = auth.role === "admin";

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2C1E16]">
      <header className="sticky top-0 z-30 border-b border-[#E6DDD0] bg-[#FAF7F2]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E6DDD0] bg-[#FFFDF9] p-1 shadow-sm">
              <img
                src="/logo-kalaseduh.png"
                alt="Logo Kala Seduh"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-semibold text-[#2C1E16]">
                  Kala Seduh &mdash; Portal Staf
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#B86B35]/40 bg-[#F5EAE0] px-2.5 py-0.5 text-[11px] font-semibold text-[#8F4E20] uppercase">
                  <ShieldCheck className="h-3 w-3 text-[#B86B35]" />
                  <span>{isAdmin ? "Admin" : "Kasir"}</span>
                </span>
              </div>
              <p className="text-xs text-[#6E5A4F]">
                {isAdmin
                  ? "Analitik Penjualan, Manajemen Rekomendasi AI & Operasional Kasir"
                  : "Workspace Kasir & Verifikasi Pembayaran Tunai"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/");
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD2C2] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-semibold text-[#2C1E16] transition hover:border-[#B86B35] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#B86B35]" />
              <span>Halaman Pelanggan</span>
            </a>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D8B6A0] bg-[#FDF4EE] px-3.5 py-1.5 text-xs font-semibold text-[#8D3B1D] transition hover:bg-[#F8E4D8] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar / Ganti PIN</span>
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pb-3 sm:px-6">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("analytics")}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm cursor-pointer ${
                activeTab === "analytics"
                  ? "bg-[#2C1E16] text-[#FAF7F2] shadow-2xs"
                  : "border border-[#DDD2C2] bg-[#FFFDF9] text-[#5A473C] hover:text-[#2C1E16]"
              }`}
            >
              <BarChart3 className="h-4 w-4 text-[#E6B38A]" />
              <span>Dashboard Analitik &amp; AI</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab("menu")}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm cursor-pointer ${
                activeTab === "menu"
                  ? "bg-[#2C1E16] text-[#FAF7F2] shadow-2xs"
                  : "border border-[#DDD2C2] bg-[#FFFDF9] text-[#5A473C] hover:text-[#2C1E16]"
              }`}
            >
              <Utensils className="h-4 w-4 text-[#B86B35]" />
              <span>Manajemen Menu</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab("cashier")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm cursor-pointer ${
              activeTab === "cashier"
                ? "bg-[#2C1E16] text-[#FAF7F2] shadow-2xs"
                : "border border-[#DDD2C2] bg-[#FFFDF9] text-[#5A473C] hover:text-[#2C1E16]"
            }`}
          >
            <ReceiptText className="h-4 w-4 text-[#B86B35]" />
            <span>Workspace Kasir</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {isAdmin && activeTab === "analytics" ? (
          <AdminAnalyticsDashboard
            staffPin={auth.pin}
            refreshKey={productsRefreshKey}
            onAuthFailure={handleLogout}
          />
        ) : isAdmin && activeTab === "menu" ? (
          <MenuManagementPanel
            staffPin={auth.pin}
            onProductCreated={() => setProductsRefreshKey((k) => k + 1)}
            onAuthFailure={handleLogout}
          />
        ) : (
          <CashierWorkspace
            staffPin={auth.pin}
            refreshKey={productsRefreshKey}
            onAuthFailure={handleLogout}
          />
        )}
      </main>
    </div>
  );
}