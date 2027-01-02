import React, { useState, useEffect, useId } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import ModalDialog from "@/components/ModalDialog";
import {
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  X,
  ShieldAlert,
  LogOut,
} from "lucide-react";

interface ChangePasswordModalProps {
  isOpen: boolean;
  forced?: boolean;
  onClose?: () => void;
  onLogout?: () => void;
}

export default function ChangePasswordModal({
  isOpen,
  forced = false,
  onClose,
  onLogout,
}: ChangePasswordModalProps) {
  const { changePassword } = useAuthStore();
  const titleId = useId();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setError(null);
      setSuccess(null);
    }
  }, [isOpen]);

  const hasMinLength = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasDigit = /[0-9]/.test(newPassword);
  const matchesConfirm = confirmPassword.length > 0 && newPassword === confirmPassword;
  const isDifferentFromCurrent =
    newPassword.length > 0 && currentPassword.length > 0 && newPassword !== currentPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Semua kolom kata sandi wajib diisi.");
      return;
    }

    if (!hasMinLength || !hasLetter || !hasDigit) {
      setError("Kata sandi baru minimal 8 karakter dan wajib mengandung huruf serta angka.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    if (newPassword === currentPassword) {
      setError("Kata sandi baru tidak boleh sama dengan kata sandi saat ini.");
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess("Kata sandi berhasil diperbarui. Sesi perangkat lain telah dikeluarkan.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      window.setTimeout(() => {
        onClose?.();
      }, 1200);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || "Gagal memperbarui kata sandi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      dismissible={!forced && !submitting}
      ariaLabelledBy={titleId}
      dialogClassName="w-full max-w-md"
      panelClassName="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden text-slate-100 animate-scale-up"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
            <KeyRound className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id={titleId} className="text-sm font-bold text-white">
              {forced ? "Wajib Ganti Kata Sandi" : "Ganti Kata Sandi"}
            </h2>
            <p className="text-[11px] text-slate-400">
              Perbarui keamanan akun SIKUAT Anda
            </p>
          </div>
        </div>
          {!forced && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog ganti kata sandi"
              className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
              disabled={submitting}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {forced && (
            <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl text-xs text-amber-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
              <span>
                Kata sandi Anda baru saja direset oleh Admin. Silakan buat kata sandi pribadi
                yang baru sebelum melanjutkan ke dashboard.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 bg-red-950/45 border border-red-500/35 p-3 rounded-xl text-xs text-red-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="flex items-start gap-2.5 bg-emerald-950/45 border border-emerald-500/35 p-3 rounded-xl text-xs text-emerald-400"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{success}</span>
            </div>
          )}

          {/* Current Password */}
          <div className="space-y-1.5">
            <label htmlFor="change-current-password" className="text-xs font-semibold text-slate-300 block">
              {forced ? "Kata Sandi Sementara" : "Kata Sandi Saat Ini"}
            </label>
            <div className="relative">
              <input
                id="change-current-password"
                name="current-password"
                type={showCurrent ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan kata sandi saat ini"
                className="w-full bg-slate-950 border border-slate-800 text-white px-3.5 pr-10 py-2.5 rounded-lg text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                disabled={submitting}
                required
                autoComplete="current-password"
                enterKeyHint="next"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                aria-label={showCurrent ? "Sembunyikan kata sandi saat ini" : "Tampilkan kata sandi saat ini"}
                aria-pressed={showCurrent}
                className="absolute right-2 top-2 p-1.5 rounded-md text-slate-500 hover:text-white cursor-pointer"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="space-y-1.5">
            <label htmlFor="change-new-password" className="text-xs font-semibold text-slate-300 block">
              Kata Sandi Baru
            </label>
            <div className="relative">
              <input
                id="change-new-password"
                name="new-password"
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter (huruf & angka)"
                className="w-full bg-slate-950 border border-slate-800 text-white px-3.5 pr-10 py-2.5 rounded-lg text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                disabled={submitting}
                required
                minLength={8}
                aria-describedby="change-password-rules"
                autoComplete="new-password"
                enterKeyHint="next"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                aria-label={showNew ? "Sembunyikan kata sandi baru" : "Tampilkan kata sandi baru"}
                aria-pressed={showNew}
                className="absolute right-2 top-2 p-1.5 rounded-md text-slate-500 hover:text-white cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
            <div id="change-password-rules" className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
              <span className={hasMinLength ? "text-emerald-400" : "text-slate-500"}>
                {hasMinLength ? "✓" : "•"} Minimal 8 karakter
              </span>
              <span className={hasLetter ? "text-emerald-400" : "text-slate-500"}>
                {hasLetter ? "✓" : "•"} Mengandung huruf
              </span>
              <span className={hasDigit ? "text-emerald-400" : "text-slate-500"}>
                {hasDigit ? "✓" : "•"} Mengandung angka
              </span>
              <span className={isDifferentFromCurrent ? "text-emerald-400" : "text-slate-500"}>
                {isDifferentFromCurrent ? "✓" : "•"} Berbeda dari lama
              </span>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="space-y-1.5">
            <label htmlFor="change-confirm-password" className="text-xs font-semibold text-slate-300 block">
              Konfirmasi Kata Sandi Baru
            </label>
            <div className="relative">
              <input
                id="change-confirm-password"
                name="confirm-password"
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full bg-slate-950 border border-slate-800 text-white px-3.5 pr-10 py-2.5 rounded-lg text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                disabled={submitting}
                required
                minLength={8}
                aria-invalid={confirmPassword.length > 0 && !matchesConfirm}
                aria-describedby={confirmPassword.length > 0 && !matchesConfirm ? "change-confirm-error" : undefined}
                autoComplete="new-password"
                enterKeyHint="done"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                aria-label={showConfirm ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"}
                aria-pressed={showConfirm}
                className="absolute right-2 top-2 p-1.5 rounded-md text-slate-500 hover:text-white cursor-pointer"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>
            {confirmPassword.length > 0 && !matchesConfirm && (
              <p id="change-confirm-error" className="text-[11px] text-rose-400">
                Konfirmasi kata sandi belum cocok.
              </p>
            )}
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-between gap-3 pt-2">
            {forced && onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                disabled={submitting}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-950/30 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                Batal
              </button>
            )}

            <button
              type="submit"
              disabled={submitting || !hasMinLength || !hasLetter || !hasDigit || !matchesConfirm}
              className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              {submitting ? "Menyimpan..." : "Simpan Kata Sandi"}
            </button>
          </div>
        </form>
    </ModalDialog>
  );
}
