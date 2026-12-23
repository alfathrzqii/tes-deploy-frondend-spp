import { useEffect } from "react";
import { Banknote, Building2, X } from "lucide-react";

interface PaymentMethodModalProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  amountText?: string;
  loading?: boolean;
  onSelect: (method: "CASH" | "TRANSFER") => void;
  onCancel: () => void;
}

export default function PaymentMethodModal({
  isOpen,
  title = "Pilih Metode Pembayaran",
  subtitle = "Pilih metode pembayaran untuk mencatat pelunasan tagihan ini, atau klik Batal untuk membatalkan.",
  amountText,
  loading = false,
  onSelect,
  onCancel,
}: PaymentMethodModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in text-xs"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1.5 pr-6">
          <h2 className="text-base font-bold text-white">{title}</h2>
          <p className="text-xs text-slate-400 leading-relaxed">{subtitle}</p>
          {amountText && (
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-mono font-bold">
              Nominal: {amountText}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => onSelect("CASH")}
            className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 hover:text-emerald-200 font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <Banknote className="w-6 h-6 text-emerald-400" />
            <span>Tunai Kasir</span>
            <span className="text-[10px] font-normal text-slate-400">Pembayaran Cash Loket</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => onSelect("TRANSFER")}
            className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-sky-600/15 hover:bg-sky-600/25 border border-sky-500/30 text-sky-300 hover:text-sky-200 font-bold transition-all cursor-pointer disabled:opacity-50"
          >
            <Building2 className="w-6 h-6 text-sky-400" />
            <span>Transfer BSI</span>
            <span className="text-[10px] font-normal text-slate-400">TF Manual Rekening</span>
          </button>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-800">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}
