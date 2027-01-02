import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import RouteGuard from "@/components/RouteGuard";
import ThemeToggle from "@/components/ThemeToggle";
import ChangePasswordModal from "@/components/ChangePasswordModal";
import {
  LayoutDashboard,
  FolderTree,
  DollarSign,
  Users,
  BookOpen,
  LogOut,
  Menu,
  X,
  User as UserIcon,
  ChevronRight,
  CreditCard,
  TrendingDown,
  PieChart,
  Shield,
  Receipt,
  History,
  KeyRound,
  Smartphone
} from "lucide-react";

export default function DashboardLayout() {
  const location = useLocation();
  const pathname = location.pathname;
  const navigate = useNavigate();
  const { user, logout, logoutAll } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const profileBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      console.error("Logout failed", err);
    }
  }, [logout, navigate]);

  const handleLogoutAll = async () => {
    try {
      await logoutAll();
      navigate("/login");
    } catch (err) {
      console.error("Logout all failed", err);
    }
  };

  // Close mobile drawer or profile menu on Escape key and restore focus to its trigger
  useEffect(() => {
    if (!sidebarOpen && !profileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (profileMenuOpen) {
        setProfileMenuOpen(false);
        profileBtnRef.current?.focus();
      } else if (sidebarOpen) {
        setSidebarOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen, profileMenuOpen]);

  // Auto logout on inactivity (10 minutes), with throttled mousemove to avoid main-thread churn
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let lastActivityAt = 0;

    const resetTimer = () => {
      const now = Date.now();
      if (now - lastActivityAt < 1000) return;
      lastActivityAt = now;

      if (timeoutId) clearTimeout(timeoutId);
      // 10 minutes of inactivity
      timeoutId = setTimeout(() => {
        alert("Sesi Anda telah berakhir karena tidak ada aktivitas. Silakan masuk kembali.");
        handleLogout();
      }, 10 * 60 * 1000);
    };

    // Events to track user activity (keydown replaces deprecated keypress)
    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart"] as const;
    events.forEach((event) => {
      window.addEventListener(event, resetTimer, { passive: true });
    });

    // Start timer on mount
    resetTimer();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      events.forEach((event) => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [handleLogout]);

  // Define navigation items with access roles
  const menuItems = [
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS", "PARENT"],
    },
    {
      name: "Manajemen Pengguna",
      href: "/users",
      icon: Shield,
      allowedRoles: ["SUPER_ADMIN"],
    },
    {
      name: "Kategori Keuangan",
      href: "/categories",
      icon: FolderTree,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN"],
    },
    {
      name: "Master Tarif SPP",
      href: "/spp-tariffs",
      icon: DollarSign,
      allowedRoles: ["SUPER_ADMIN"], // Only SUPER_ADMIN
    },
    {
      name: "Daftar Siswa",
      href: "/students",
      icon: Users,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS"],
    },
    {
      name: "Pembayaran SPP",
      href: "/payments",
      icon: CreditCard,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN"],
    },
    {
      name: "Daftar Invoice",
      href: "/invoices",
      icon: Receipt,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN"],
    },
    {
      name: "Tunggakan SPP",
      href: "/unpaid",
      icon: TrendingDown,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS"],
    },
    {
      name: "Rekap Kelas",
      href: "/class-recap",
      icon: PieChart,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN", "WALI_KELAS"],
    },
    {
      name: "Buku Kas",
      href: "/transactions",
      icon: BookOpen,
      allowedRoles: ["SUPER_ADMIN", "UNIT_ADMIN"],
    },
    {
      name: "Log Aktivitas",
      href: "/activity-logs",
      icon: History,
      allowedRoles: ["SUPER_ADMIN"],
    },
  ];

  // Filter menu items by user role
  const filteredMenuItems = menuItems.filter(
    (item) => user && item.allowedRoles.includes(user.role)
  );

  return (
    <RouteGuard>
      <div className="min-h-screen flex bg-slate-950 text-slate-100 font-sans">
        <a
          href="#main-content"
          className="visually-hidden fixed top-3 left-3 z-50 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold shadow-lg"
        >
          Lewati ke konten utama
        </a>

        {/* Background Gradients */}
        <div className="absolute top-0 right-0 w-[40%] h-[30%] bg-indigo-600/5 rounded-full blur-[100px] pointer-events-none" aria-hidden="true"></div>
        <div className="absolute bottom-0 left-0 w-[40%] h-[30%] bg-violet-600/5 rounded-full blur-[100px] pointer-events-none" aria-hidden="true"></div>

        {/* Sidebar for Desktop */}
        <aside className="hidden lg:flex flex-col w-64 bg-slate-900/60 backdrop-blur-xl border-r border-slate-800/80 shrink-0 sticky top-0 h-screen z-20">
          {/* Sidebar Header / Logo */}
          <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800/50">
            <img
              src="/logo-sikuat.png"
              alt="SIKUAT Logo"
              width={36}
              height={36}
              className="w-9 h-9 object-contain"
            />
            <div className="flex flex-col">
              <span className="font-extrabold tracking-tight text-white text-sm leading-none">
                SIKUAT
              </span>
              <span className="text-[9px] font-semibold text-amber-400/90 tracking-tight leading-tight mt-0.5 truncate max-w-[140px]">
                Al Uswah Terpadu
              </span>
            </div>
          </div>

          {/* Sidebar Navigation */}
          <nav aria-label="Navigasi utama" className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
            {filteredMenuItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                    isActive
                      ? "bg-indigo-100 text-indigo-700 border border-indigo-300 font-semibold shadow-xs dark:bg-gradient-to-r dark:from-indigo-500/20 dark:to-violet-500/10 dark:text-indigo-300 dark:border-indigo-500/30 dark:shadow-inner"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/35 border border-transparent dark:hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      aria-hidden="true"
                      className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                        isActive ? "text-indigo-700 dark:text-indigo-300" : "text-slate-400 group-hover:text-slate-200"
                      }`}
                    />
                    <span>{item.name}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" aria-hidden="true" />}
                </Link>
              );
            })}
          </nav>

          {/* Sidebar Footer / Logout */}
          <div className="p-4 border-t border-slate-800/50">
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-950/20 border border-transparent hover:border-red-500/10 transition-all group cursor-pointer"
            >
              <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        {/* Sidebar Mobile Overlay */}
        {sidebarOpen && (
          <div
            className="lg:hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          ></div>
        )}

        {/* Sidebar for Mobile (`inert` when closed prevents keyboard focus entering off-screen drawer) */}
        <aside
          id="mobile-sidebar"
          aria-label="Menu navigasi seluler"
          inert={!sidebarOpen}
          className={`lg:hidden fixed inset-y-0 left-0 w-64 bg-slate-900 z-40 transform transition-transform duration-300 ease-in-out flex flex-col border-r border-slate-800 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <img
                src="/logo-sikuat.png"
                alt="SIKUAT Logo"
                width={36}
                height={36}
                className="w-9 h-9 object-contain"
              />
              <div className="flex flex-col">
                <span className="font-extrabold tracking-tight text-white text-sm leading-none">
                  SIKUAT
                </span>
                <span className="text-[9px] font-semibold text-amber-400/90 tracking-tight leading-tight mt-0.5">
                  Al Uswah Terpadu
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                mobileMenuBtnRef.current?.focus();
              }}
              aria-label="Tutup menu navigasi"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 dark:hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Navigasi seluler" className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
            {filteredMenuItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? "bg-indigo-100 text-indigo-700 border border-indigo-300 font-semibold shadow-xs dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent dark:hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 ${isActive ? "text-indigo-700 dark:text-indigo-300" : ""}`}
                      aria-hidden="true"
                    />
                    <span>{item.name}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" aria-hidden="true" />}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-950/20 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 z-10 relative">
          {/* Header */}
          <header className="h-16 flex items-center justify-between px-6 bg-slate-900/40 backdrop-blur-xl border-b border-slate-800/50 sticky top-0 z-20">
            <div className="flex items-center gap-4">
              {/* Mobile hamburger menu toggle */}
              <button
                ref={mobileMenuBtnRef}
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka menu navigasi"
                aria-expanded={sidebarOpen}
                aria-controls="mobile-sidebar"
                className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 dark:hover:text-white transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
              <h2 className="text-base font-semibold text-white tracking-tight capitalize">
                {pathname.replace("/", "").replace("-", " ") || "Dashboard"}
              </h2>
            </div>

            {/* User Profile Info & Theme Toggle */}
            <div className="flex items-center gap-4 relative">
              <ThemeToggle />
              
              {user && (
                <>
                  <button
                    ref={profileBtnRef}
                    type="button"
                    onClick={() => setProfileMenuOpen((open) => !open)}
                    aria-haspopup="menu"
                    aria-expanded={profileMenuOpen}
                    aria-controls="profile-dropdown-menu"
                    aria-label={`Menu akun ${user.name}`}
                    className="flex items-center gap-3 cursor-pointer hover:bg-slate-800/30 p-1.5 rounded-xl transition-all border border-transparent hover:border-slate-800/50 text-left"
                  >
                    <div className="text-right hidden sm:block">
                      <p className="text-xs font-semibold text-white leading-tight">
                        {user.name}
                      </p>
                      <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">
                        {user.role.replace("_", " ")}
                      </p>
                    </div>
                    <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700/85 flex items-center justify-center text-slate-300 shadow-inner">
                      <UserIcon className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </button>

                  {profileMenuOpen && (
                    <>
                      {/* Invisible backdrop to dismiss dropdown on click outside */}
                      <div
                        className="fixed inset-0 z-40 cursor-default"
                        aria-hidden="true"
                        onClick={() => setProfileMenuOpen(false)}
                      />
                      <div
                        id="profile-dropdown-menu"
                        role="menu"
                        aria-label="Menu profil pengguna"
                        className="absolute right-0 top-12 w-52 bg-slate-900 border border-slate-850 p-4 rounded-xl shadow-2xl space-y-3 z-50 animate-fade-in text-[11px]"
                      >
                        <div className="space-y-1">
                          <p className="font-extrabold text-white truncate">{user.name}</p>
                          <p className="text-[10px] text-slate-500 font-mono truncate">{user.phoneNumber}</p>
                          <p className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/15 font-bold inline-block uppercase mt-1">
                            {user.role.replace("_", " ")}
                          </p>
                        </div>
                        <hr className="border-slate-800" aria-hidden="true" />
                        <div className="space-y-2">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              setChangePasswordOpen(true);
                            }}
                            className="flex items-center gap-2 w-full text-left font-semibold text-slate-300 hover:text-white transition-colors py-1 rounded cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                            <span>Ganti Kata Sandi</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogoutAll}
                            className="flex items-center gap-2 w-full text-left font-semibold text-amber-400 hover:text-amber-300 transition-colors py-1 rounded cursor-pointer"
                          >
                            <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Keluar Semua Perangkat</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className="flex items-center gap-2 w-full text-left font-bold text-rose-450 hover:text-rose-350 transition-colors py-1 rounded cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Keluar dari Akun</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </header>

          {/* Children Pages */}
          <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto p-6 md:p-8 focus:outline-none">
            <div className="max-w-6xl mx-auto space-y-6">
              <Outlet />
            </div>
          </main>
        </div>

        <ChangePasswordModal
          isOpen={Boolean(user?.mustChangePassword) || changePasswordOpen}
          forced={Boolean(user?.mustChangePassword)}
          onClose={() => setChangePasswordOpen(false)}
          onLogout={handleLogout}
        />
      </div>
    </RouteGuard>
  );
}
