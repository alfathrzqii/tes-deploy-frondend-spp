import React, { useState, useEffect, useId } from "react";
import { api } from "@/lib/api";
import ModalDialog from "@/components/ModalDialog";
import {
  KeyRound,
  X,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  MessageCircle,
  ShieldAlert,
} from "lucide-react";

export interface ResetPasswordTargetUser {
  id: number;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: string;
}

interface ResetPasswordModalProps {
  user: ResetPasswordTargetUser | null;
  onClose: () => void;
  onSuccess?: () => void;
}

function formatIndonesiaWhatsAppNumber(phoneNumber: string | null): string | null {
  if (!phoneNumber) return null;
  const digits = phoneNumber.replace(/[^0-9]/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  return digits;
}

export default function ResetPasswordModal({
  user,
  onClose,
  onSuccess,
}: ResetPasswordModalProps) {
  const titleId = useId();
  const [customPassword, setCustomPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomPassword("");
      setError(null);
      setTemporaryPassword(null);
      setCopied(false);
    }
  }, [user]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);

    const trimmed = customPassword.trim();
    if (trimmed) {
      if (trimmed.length < 8 || !/[A-Za-z]/.test(trimmed) || !/[0-9]/.test(trimmed)) {
        setError("Password custom minimal 8 karakter dan wajib mengandung huruf serta angka.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = trimmed ? { newPassword: trimmed } : {};
      const response = await api.post(`/users/${user.id}/reset-password`, payload);
      setTemporaryPassword(response.data.data.temporaryPassword);
      onSuccess?.();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mereset kata sandi pengguna.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Gagal menyalin ke clipboard. Silakan salin manual.");
    }
  };

  const waNumber = formatIndonesiaWhatsAppNumber(user?.phoneNumber ?? null);
  const waHref =
    user && waNumber && temporaryPassword
      ? `https://wa.me/${waNumber}?text=${encodeURIComponent(
          `Assalamu'alaikum ${user.name},\n\nKata sandi akun SIKUAT Yayasan Al-Uswah Anda telah direset oleh Admin.\n\nID Login: ${
            user.phoneNumber || user.email || "-"
          }\nKata Sandi Sementara: ${temporaryPassword}\n\nDemi keamanan, sistem akan meminta Anda mengganti kata sandi saat login pertama kali.`
        )}`
      : null;

  return (
    <ModalDialog
      isOpen={Boolean(user)}
      onClose={onClose}
      dismissible={!submitting}
      ariaLabelledBy={titleId}
      dialogClassName="w-full max-w-md"
      panelClassName="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden text-slate-100 animate-scale-up"
    >
      {user && (
        <>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id={titleId} className="text-sm font-bold text-white">
                Reset Kata Sandi Pengguna
              </h2>
              <p className="text-[11px] text-slate-400 truncate max-w-[260px]">
                {user.name} ({user.phoneNumber || user.email || "-"})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup dialog reset kata sandi"
            className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 bg-red-950/45 border border-red-500/35 p-3 rounded-xl text-xs text-red-400"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {!temporaryPassword ? (
            <form onSubmit={handleReset} className="space-y-4">
              <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/25 p-3 rounded-xl text-xs text-amber-200">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
                <span>
                  Seluruh sesi login aktif milik <strong>{user.name}</strong> akan segera
                  dikeluarkan, dan pengguna wajib mengganti kata sandi saat login berikutnya.
                </span>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reset-custom-password" className="text-xs font-semibold text-slate-300 block">
                  Kata Sandi Sementara (Opsional)
                </label>
                <input
                  id="reset-custom-password"
                  name="temporary-password"
                  type="text"
                  autoComplete="new-password"
                  spellCheck={false}
                  aria-describedby="reset-custom-password-hint"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Kosongkan untuk generate otomatis 10 karakter"
                  className="w-full bg-slate-950 border border-slate-800 text-white px-3.5 py-2.5 rounded-lg text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                  disabled={submitting}
                />
                <p id="reset-custom-password-hint" className="text-[11px] text-slate-500">
                  Jika diisi manual: minimal 8 karakter, wajib kombinasi huruf dan angka.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-lg text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 transition-colors"
                >
                  {submitting ? "Mereset..." : "Reset Kata Sandi"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div
                role="status"
                className="flex items-start gap-2.5 bg-emerald-950/45 border border-emerald-500/35 p-3 rounded-xl text-xs text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                <span>
                  Kata sandi berhasil direset. Salin atau kirim kata sandi sementara di bawah
                  ini — <strong>hanya ditampilkan sekali</strong>.
                </span>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-center space-y-1.5">
                <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold">
                  Kata Sandi Sementara
                </p>
                <p className="text-2xl font-mono font-extrabold tracking-widest text-amber-300 select-all">
                  {temporaryPassword}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Salin Password
                    </>
                  )}
                </button>
                <span role="status" className="visually-hidden">
                  {copied ? "Kata sandi sementara tersalin ke clipboard" : ""}
                </span>

                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Kirim via WhatsApp
                  </a>
                )}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
        </div>
        </>
      )}
    </ModalDialog>
  );
}
