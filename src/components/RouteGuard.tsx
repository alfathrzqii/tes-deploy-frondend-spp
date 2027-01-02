import { useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";

type UserRole = "SUPER_ADMIN" | "UNIT_ADMIN" | "WALI_KELAS" | "PARENT";

interface RouteGuardProps {
  children: React.ReactNode;
  allowedRoles?: readonly UserRole[];
}

export default function RouteGuard({ children, allowedRoles }: RouteGuardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;
  const fullPath = `${location.pathname}${location.search}`;
  const { user, isAuthenticated, loading, fetchMe } = useAuthStore();

  const allowedRolesKey = allowedRoles ? allowedRoles.join(",") : "";
  const normalizedAllowedRoles = useMemo<UserRole[] | undefined>(
    () => (allowedRolesKey ? (allowedRolesKey.split(",") as UserRole[]) : undefined),
    [allowedRolesKey]
  );

  useEffect(() => {
    let cancelled = false;

    const checkAuth = async () => {
      let currentUser = user;

      // If we don't have user info in state, try to fetch it from backend session
      if (!currentUser) {
        currentUser = await fetchMe();
      }

      if (cancelled) return;

      // If user is still not authenticated, redirect to login page
      if (!currentUser) {
        if (pathname !== "/login") {
          navigate(`/login?redirect=${encodeURIComponent(fullPath)}`, { replace: true });
        }
        return;
      }

      // If user is authenticated but doesn't have the required role, redirect to dashboard root
      if (normalizedAllowedRoles && !normalizedAllowedRoles.includes(currentUser.role)) {
        navigate("/dashboard", { replace: true });
      }
    };

    checkAuth();

    return () => {
      cancelled = true;
    };
  }, [user, fetchMe, navigate, pathname, fullPath, normalizedAllowedRoles]);

  const isUnauthorizedRole = Boolean(
    user && normalizedAllowedRoles && !normalizedAllowedRoles.includes(user.role)
  );

  // Block children synchronously while checking auth, unauthenticated, or lacking required role
  if (loading || ((!isAuthenticated || !user) && pathname !== "/login") || isUnauthorizedRole) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-slate-100"
      >
        <div className="relative flex items-center justify-center" aria-hidden="true">
          {/* Animated pulsing outer rings */}
          <div className="absolute w-24 h-24 rounded-full border border-indigo-500/35 animate-ping duration-1000"></div>
          <div className="absolute w-16 h-16 rounded-full border border-indigo-500/20 animate-pulse"></div>
          {/* Spinner */}
          <div className="w-12 h-12 rounded-full border-t-2 border-r-2 border-indigo-500 animate-spin"></div>
        </div>
        <p className="mt-6 text-sm font-medium tracking-widest text-indigo-400 uppercase animate-pulse">
          {isUnauthorizedRole ? "Mengalihkan..." : "Memuat Sesi..."}
        </p>
      </div>
    );
  }

  // If authenticated and authorized, render children
  return <>{children}</>;
}
