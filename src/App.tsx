import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import RouteGuard from "./components/RouteGuard";

const LoginPage = lazy(() => import("./app/login/page"));
const CekTagihanPage = lazy(() => import("./app/cek-tagihan/page"));
const DashboardLayout = lazy(() => import("./app/(dashboard)/layout"));
const DashboardPage = lazy(() => import("./app/(dashboard)/dashboard/page"));
const CategoriesPage = lazy(() => import("./app/(dashboard)/categories/page"));
const SppTariffsPage = lazy(() => import("./app/(dashboard)/spp-tariffs/page"));
const StudentsPage = lazy(() => import("./app/(dashboard)/students/page"));
const PaymentsPage = lazy(() => import("./app/(dashboard)/payments/page"));
const InvoicesPage = lazy(() => import("./app/(dashboard)/invoices/page"));
const UnpaidPage = lazy(() => import("./app/(dashboard)/unpaid/page"));
const ClassRecapPage = lazy(() => import("./app/(dashboard)/class-recap/page"));
const TransactionsPage = lazy(() => import("./app/(dashboard)/transactions/page"));
const UsersPage = lazy(() => import("./app/(dashboard)/users/page"));
const ActivityLogsPage = lazy(() => import("./app/(dashboard)/activity-logs/page"));

const ALL_ROLES = ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS", "PARENT"] as const;
const SUPER_ADMIN_ONLY = ["SUPER_ADMIN"] as const;
const ADMIN_ROLES = ["SUPER_ADMIN", "UNIT_ADMIN"] as const;
const STAFF_ROLES = ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS"] as const;

const ROUTE_TITLES: Record<string, string> = {
  "/login": "Masuk | SIKUAT",
  "/cek-tagihan": "Cek Tagihan SPP | SIKUAT",
  "/dashboard": "Dashboard | SIKUAT",
  "/categories": "Kategori Keuangan | SIKUAT",
  "/spp-tariffs": "Master Tarif SPP | SIKUAT",
  "/students": "Daftar Siswa | SIKUAT",
  "/payments": "Kasir Pembayaran | SIKUAT",
  "/invoices": "Daftar Tagihan & Invoice | SIKUAT",
  "/unpaid": "Laporan Tunggakan | SIKUAT",
  "/class-recap": "Rekap Kelas | SIKUAT",
  "/transactions": "Jurnal Buku Kas | SIKUAT",
  "/users": "Manajemen Pengguna | SIKUAT",
  "/activity-logs": "Log Aktivitas | SIKUAT",
};

function RouteTitleManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title =
      ROUTE_TITLES[pathname] || "SIKUAT - Sistem Informasi Keuangan Al Uswah Terpadu";
  }, [pathname]);

  return null;
}

function PageLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-slate-100 gap-3"
    >
      <div
        className="w-10 h-10 rounded-full border-2 border-slate-800 border-t-indigo-500 animate-spin"
        aria-hidden="true"
      />
      <p className="text-xs text-slate-400 font-medium">Memuat halaman...</p>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <RouteTitleManager />
      <Suspense fallback={<PageLoadingFallback />}>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/cek-tagihan" element={<CekTagihanPage />} />

          {/* Protected Dashboard Routes */}
          <Route element={<DashboardLayout />}>
            <Route
              path="/dashboard"
              element={
                <RouteGuard allowedRoles={ALL_ROLES}>
                  <DashboardPage />
                </RouteGuard>
              }
            />
            <Route
              path="/categories"
              element={
                <RouteGuard allowedRoles={ADMIN_ROLES}>
                  <CategoriesPage />
                </RouteGuard>
              }
            />
            <Route
              path="/spp-tariffs"
              element={
                <RouteGuard allowedRoles={SUPER_ADMIN_ONLY}>
                  <SppTariffsPage />
                </RouteGuard>
              }
            />
            <Route
              path="/students"
              element={
                <RouteGuard allowedRoles={STAFF_ROLES}>
                  <StudentsPage />
                </RouteGuard>
              }
            />
            <Route
              path="/payments"
              element={
                <RouteGuard allowedRoles={ADMIN_ROLES}>
                  <PaymentsPage />
                </RouteGuard>
              }
            />
            <Route
              path="/invoices"
              element={
                <RouteGuard allowedRoles={ADMIN_ROLES}>
                  <InvoicesPage />
                </RouteGuard>
              }
            />
            <Route
              path="/unpaid"
              element={
                <RouteGuard allowedRoles={STAFF_ROLES}>
                  <UnpaidPage />
                </RouteGuard>
              }
            />
            <Route
              path="/class-recap"
              element={
                <RouteGuard allowedRoles={STAFF_ROLES}>
                  <ClassRecapPage />
                </RouteGuard>
              }
            />
            <Route
              path="/transactions"
              element={
                <RouteGuard allowedRoles={ADMIN_ROLES}>
                  <TransactionsPage />
                </RouteGuard>
              }
            />
            <Route
              path="/users"
              element={
                <RouteGuard allowedRoles={SUPER_ADMIN_ONLY}>
                  <UsersPage />
                </RouteGuard>
              }
            />
            <Route
              path="/activity-logs"
              element={
                <RouteGuard allowedRoles={SUPER_ADMIN_ONLY}>
                  <ActivityLogsPage />
                </RouteGuard>
              }
            />
          </Route>

          {/* Redirect from root or fallback to dashboard */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}
