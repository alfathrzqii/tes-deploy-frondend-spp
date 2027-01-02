import { useId } from "react";
import { Printer, X } from "lucide-react";
import ModalDialog from "@/components/ModalDialog";
import { MONTHS, formatRupiah } from "@/lib/formatters";
import { getInvoiceTypeLabel, type DBInvoice } from "@/services/paymentService";

interface ReceiptSelectionModalProps {
  isOpen: boolean;
  studentName: string;
  invoices: DBInvoice[];
  selectedKeys: string[];
  onToggleKey: (key: string) => void;
  onClose: () => void;
  onConfirmPrint: (selectedInvoices: DBInvoice[]) => void;
}

export default function ReceiptSelectionModal({
  isOpen,
  studentName,
  invoices,
  selectedKeys,
  onToggleKey,
  onClose,
  onConfirmPrint,
}: ReceiptSelectionModalProps) {
  const titleId = useId();

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      dialogClassName="w-full max-w-lg"
      panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative space-y-4 text-xs text-slate-100 animate-scale-up"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup dialog pilih kwitansi"
        className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>

      <h2 id={titleId} className="text-base font-bold text-white flex items-center gap-2 pr-6">
        <Printer className="w-5 h-5 text-indigo-400" aria-hidden="true" />
        Pilih Kwitansi untuk Cetak A4 (Maksimal 4)
      </h2>
        <p className="text-xs text-slate-400">
          Centang hingga 4 tagihan/bulan milik <b>{studentName}</b> yang ingin dicetak bersama dalam
          1 lembar kertas A4:
        </p>

        <div className="max-h-60 overflow-y-auto space-y-2 border border-slate-800 p-3 rounded-xl bg-slate-950">
          {invoices.map((inv) => {
            const key = `${inv.invoiceType}-${inv.month}-${inv.year}`;
            const isChecked = selectedKeys.includes(key);
            return (
              <label
                key={key}
                className={`flex items-center justify-between p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                  isChecked
                    ? "bg-indigo-600/15 border-indigo-500/50 text-indigo-200"
                    : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleKey(key)}
                    className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                  />
                  <div>
                    <p className="font-bold text-white">
                      {getInvoiceTypeLabel(inv.invoiceType)} -{" "}
                      {inv.invoiceType === "SPP" || inv.invoiceType === "FULLDAY"
                        ? `${MONTHS.find((m) => m.value === inv.month)?.name} ${inv.year}`
                        : `Tahun ${inv.year}`}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      Nominal: {formatRupiah(inv.amount)} | Status:{" "}
                      <span
                        className={
                          inv.status === "PAID"
                            ? "text-emerald-400 font-bold"
                            : "text-amber-400 font-bold"
                        }
                      >
                        {inv.status === "PAID" ? "LUNAS" : "BELUM LUNAS"}
                      </span>
                    </p>
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <span className="text-xs text-indigo-400 font-semibold">
            {selectedKeys.length} / 4 kwitansi terpilih
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-lg transition-all text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedKeys.length === 0) {
                  alert("Pilih minimal 1 kwitansi untuk dicetak");
                  return;
                }
                const targetInvs = invoices.filter((i) =>
                  selectedKeys.includes(`${i.invoiceType}-${i.month}-${i.year}`)
                );
                onConfirmPrint(targetInvs);
              }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-md transition-all text-xs cursor-pointer flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" aria-hidden="true" /> Cetak Lembar A4 ({selectedKeys.length})
            </button>
          </div>
        </div>
    </ModalDialog>
  );
}
