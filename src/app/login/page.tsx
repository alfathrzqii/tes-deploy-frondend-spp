import { useState, useEffect, Suspense } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { KeyRound, Phone, AlertCircle, Eye, EyeOff, MessageCircle } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { buildAdminWhatsAppUrl } from "@/lib/paymentConfig";

function LoginForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated, error, clearError, loading } = useAuthStore();

  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState("");

  const rawRedirect = searchParams.get("redirect");
  const redirectUrl =
    rawRedirect &&
    rawRedirect.startsWith("/") &&
    !rawRedirect.startsWith("//") &&
    !rawRedirect.startsWith("/login")
      ? rawRedirect
      : "/dashboard";

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectUrl, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectUrl]);

  // Clear errors on mount or values change
  useEffect(() => {
    clearError();
    setValidationError("");
  }, [phoneNumber, password, clearError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");

    if (!phoneNumber || !password) {
      setValidationError("Semua kolom input wajib diisi");
      return;
    }

    try {
      await login(phoneNumber.trim(), password);
      // Success will trigger redirect via useEffect
    } catch {
      // Error handled by store
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-slate-950 overflow-hidden px-4">
      {/* Theme Toggle Button */}
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      {/* Decorative Gradient Background Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/10 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Main Glassmorphic Card */}
      <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-8 rounded-2xl shadow-2xl relative z-10">
        
        {/* Logo / Header */}
        <div className="text-center mb-8">
          <img
            src="/logo-sikuat.png"
            alt="SIKUAT Logo"
            width={80}
            height={80}
            className="w-20 h-20 mx-auto object-contain mb-3 drop-shadow-md"
          />
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            SIKUAT
          </h1>
          <p className="text-amber-400 font-semibold text-xs mt-1">
            Sistem Informasi Keuangan Al Uswah Terpadu
          </p>
          <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 mt-2.5 font-medium">
            <span>🛡️ Amanah</span>
            <span>•</span>
            <span>📊 Transparan</span>
            <span>•</span>
            <span>👥 Terintegrasi</span>
          </div>
        </div>

        {/* Errors Display */}
        {(error || validationError) && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 bg-red-950/45 border border-red-500/35 p-3 rounded-lg text-xs text-red-400"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{validationError || error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Identifier (Email or Phone) field */}
          <div className="space-y-1.5">
            <label htmlFor="login-identifier" className="text-xs font-semibold text-slate-300 block">
              Email / Nomor Handphone (HP)
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" aria-hidden="true" />
              <input
                id="login-identifier"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                required
                placeholder="Contoh: 081234567890 atau admin@sekolah.sch.id"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white pl-10 pr-4 py-2.5 rounded-lg text-sm placeholder:text-slate-650 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                disabled={loading}
              />
            </div>
          </div>

          {/* Password field */}
          <div className="space-y-1.5">
            <label htmlFor="login-password" className="text-xs font-semibold text-slate-300 block">
              Kata Sandi
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" aria-hidden="true" />
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white pl-10 pr-10 py-2.5 rounded-lg text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={showPassword}
                className="absolute right-2 top-2 p-1.5 rounded-md text-slate-500 hover:text-white transition-colors cursor-pointer"
                disabled={loading}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white py-2.5 rounded-lg font-medium text-sm transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-950 shadow-lg shadow-indigo-500/10 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center mt-6"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
            ) : (
              "Masuk ke Dashboard"
            )}
          </button>
        </form>

        <div className="mt-4 space-y-2.5 text-center">
          <div>
            <Link
              to="/cek-tagihan"
              className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold tracking-wide transition-all border-b border-dashed border-indigo-500/30 hover:border-indigo-400 pb-0.5"
            >
              Cek Tagihan & Bayar SPP Online (Tanpa Login) →
            </Link>
          </div>
          <div className="pt-1">
            <a
              href={buildAdminWhatsAppUrl(
                "Assalamu'alaikum Admin Keuangan Yayasan Al-Uswah, saya lupa kata sandi akun SIKUAT dan mohon bantuan reset password."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-emerald-400 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Lupa kata sandi? Hubungi Admin via WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen w-full flex flex-col items-center justify-center bg-slate-950 text-slate-100"
      >
        <div className="w-12 h-12 rounded-full border-t-2 border-r-2 border-indigo-500 animate-spin" aria-hidden="true"></div>
        <span className="visually-hidden">Memuat halaman login...</span>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
