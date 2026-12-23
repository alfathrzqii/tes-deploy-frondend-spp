import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "./app/login/page";
import CekTagihanPage from "./app/cek-tagihan/page";
import DashboardPage from "./app/(dashboard)/dashboard/page";
import CategoriesPage from "./app/(dashboard)/categories/page";
import SppTariffsPage from "./app/(dashboard)/spp-tariffs/page";
import StudentsPage from "./app/(dashboard)/students/page";
import PaymentsPage from "./app/(dashboard)/payments/page";
import InvoicesPage from "./app/(dashboard)/invoices/page";
import UnpaidPage from "./app/(dashboard)/unpaid/page";
import ClassRecapPage from "./app/(dashboard)/class-recap/page";
import TransactionsPage from "./app/(dashboard)/transactions/page";
import UsersPage from "./app/(dashboard)/users/page";
import ActivityLogsPage from "./app/(dashboard)/activity-logs/page";
import DashboardLayout from "./app/(dashboard)/layout";
import RouteGuard from "./components/RouteGuard";

const ALL_ROLES = ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS", "PARENT"] as const;
const SUPER_ADMIN_ONLY = ["SUPER_ADMIN"] as const;
const ADMIN_ROLES = ["SUPER_ADMIN", "UNIT_ADMIN"] as const;
const STAFF_ROLES = ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS"] as const;

export default function App() {
  return (
    <Router>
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
    </Router>
  );
}
