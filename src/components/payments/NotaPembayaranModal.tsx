import { useId } from "react";
import { Receipt, Printer, MessageCircle, X } from "lucide-react";
import ModalDialog from "@/components/ModalDialog";
import { MONTHS, formatRupiah, formatTerbilang } from "@/lib/formatters";
import {
  getInvoiceTypeLabel,
  getPaymentMethodDetails,
  getPaymentUnitName,
  type PaymentReceiptData,
  type PaymentStudent,
} from "@/services/paymentService";

interface NotaPembayaranModalProps {
  isOpen: boolean;
  receiptData: PaymentReceiptData | null;
  student: PaymentStudent | null;
  cashierName?: string;
  whatsappLink: string;
  onClose: () => void;
  onPrintSingle: () => void;
  onOpenPrintA4: () => void;
}

export default function NotaPembayaranModal({
  isOpen,
  receiptData,
  student,
  cashierName,
  whatsappLink,
  onClose,
  onPrintSingle,
  onOpenPrintA4,
}: NotaPembayaranModalProps) {
  const titleId = useId();
  const showModal = Boolean(isOpen && receiptData && student);

  const methodInfo = receiptData
    ? getPaymentMethodDetails(receiptData.paymentMethod, receiptData.midtransOrderId)
    : null;
  const paidAmount = receiptData
    ? Number(receiptData.paidAmount ?? receiptData.amount ?? 0)
    : 0;

  return (
    <ModalDialog
      isOpen={showModal}
      onClose={onClose}
      ariaLabelledBy={titleId}
      dialogClassName="w-full max-w-lg no-print"
      panelClassName="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden relative text-slate-100 animate-scale-up max-h-[92dvh] overflow-y-auto"
    >
      {receiptData && student && methodInfo && (
        <>
        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-indigo-400" aria-hidden="true" />
            <h2 id={titleId} className="font-bold text-sm text-white">
              Kwitansi Nota Pembayaran Resmi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kwitansi pembayaran"
            className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Printable Receipt Body - Formal Indonesian Kwitansi Format */}
        <div id="printable-receipt" className="p-6 space-y-5 text-xs bg-slate-900">
          {/* Kop Surat Resmi */}
          <div className="flex items-center justify-between border-b-2 border-slate-700 pb-3 print-header-line">
            <div className="flex items-center gap-3">
              <img
                src="/logo-sikuat.png"
                alt="SIKUAT Logo"
                width={56}
                height={56}
                className="w-14 h-14 object-contain"
              />
              <div>
                <h2 className="text-base font-black text-white tracking-tight uppercase leading-tight">
                  YAYASAN AL USWAH TERPADU
                </h2>
                <p className="text-xs font-extrabold text-amber-400">
                  SISTEM INFORMASI KEUANGAN AL USWAH TERPADU (SIKUAT)
                </p>
                <p className="text-[9px] text-slate-400 mt-0.5">
                  Jl. Al Uswah Terpadu • Telp: (031) 8900-123 • Email: sikuat@aluswah.sch.id
                </p>
              </div>
            </div>
            <div className="text-right border-l border-slate-800 pl-4">
              <span
                className={`inline-block px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider border ${
                  receiptData.status === "PAID"
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                }`}
              >
                {receiptData.status === "PAID" ? "LUNAS / SAH" : "TERBAYAR SEBAGIAN"}
              </span>
              <p className="text-[10px] font-mono text-slate-300 font-bold mt-1">
                No. Kwitansi: #KW-{receiptData.year || 2026}-
                {receiptData.id || receiptData.invoiceId || "-"}
              </p>
            </div>
          </div>

          {/* Judul Dokumen */}
          <div className="text-center pt-1 pb-1">
            <h3 className="text-sm font-black text-white uppercase tracking-widest border-b border-indigo-500/30 inline-block pb-0.5">
              KUITANSI BUKTI PEMBAYARAN RESMI
            </h3>
          </div>

          {/* Tabel Detail Kwitansi Formal */}
          <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-2.5 text-[11px] print-border-box">
            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 text-slate-400 font-semibold">Telah Diterima Dari</span>
              <span className="col-span-1 text-slate-500">:</span>
              <span className="col-span-7 font-bold text-white">{student.parent?.name || "Wali Murid"}</span>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 text-slate-400 font-semibold">Nama Siswa / NIS</span>
              <span className="col-span-1 text-slate-500">:</span>
              <span className="col-span-7 font-semibold text-slate-200">
                {student.name}{" "}
                <span className="font-mono text-indigo-400">({student.studentNumber})</span>
              </span>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 text-slate-400 font-semibold">Unit Sekolah & Kelas</span>
              <span className="col-span-1 text-slate-500">:</span>
              <span className="col-span-7 text-slate-200">
                Unit {getPaymentUnitName(student.schoolUnitId)} • Kelas {student.className}
              </span>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 text-slate-400 font-semibold">Guna Pembayaran</span>
              <span className="col-span-1 text-slate-500">:</span>
              <span className="col-span-7 font-bold text-emerald-400">
                {receiptData.invoiceType === "SPP"
                  ? `Pembayaran SPP Bulanan - ${MONTHS.find((m) => m.value === receiptData.month)?.name} ${receiptData.year}`
                  : receiptData.invoiceType === "FULLDAY"
                  ? `Biaya Fullday Bulanan - ${MONTHS.find((m) => m.value === receiptData.month)?.name} ${receiptData.year}`
                  : `${getInvoiceTypeLabel(receiptData.invoiceType)} ${receiptData.year}`}
              </span>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 text-slate-400 font-semibold">Metode Pembayaran</span>
              <span className="col-span-1 text-slate-500">:</span>
              <span className="col-span-7 font-bold text-indigo-400">{methodInfo.methodLabel}</span>
            </div>

            <div className="grid grid-cols-12 gap-2 border-t border-slate-850 pt-2.5">
              <span className="col-span-4 text-slate-400 font-semibold">Terbilang</span>
              <span className="col-span-1 text-slate-500">:</span>
              <span className="col-span-7 italic font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                {formatTerbilang(paidAmount)}
              </span>
            </div>

            {receiptData.status !== "PAID" && Number(receiptData.remainingAmount || 0) > 0 && (
              <div className="grid grid-cols-12 gap-2 border-t border-slate-850 pt-2.5">
                <span className="col-span-4 text-slate-400 font-semibold">
                  Total / Sisa Tagihan
                </span>
                <span className="col-span-1 text-slate-500">:</span>
                <span className="col-span-7 font-mono text-amber-300 font-bold">
                  {formatRupiah(Number(receiptData.amount || 0))} (Sisa:{" "}
                  {formatRupiah(Number(receiptData.remainingAmount || 0))})
                </span>
              </div>
            )}
          </div>

          {/* Banner Total Jumlah Rp & Tanda Tangan */}
          <div className="bg-gradient-to-r from-emerald-950/60 via-emerald-900/30 to-slate-950 border-2 border-emerald-500/40 p-4 rounded-xl flex items-center justify-between print-border-box">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {methodInfo.amountTitle}
              </p>
              <p className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                Metode: {methodInfo.methodLabel}
              </p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-emerald-400 font-mono tracking-tight">
                {formatRupiah(paidAmount)}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 grid grid-cols-2 gap-4 items-end text-[11px]">
            <div className="space-y-1 text-[10px] text-slate-500">
              <p className="italic">Catatan:</p>
              <p className="text-slate-400">{methodInfo.noteText}</p>
              <p className="text-slate-400">
                • Kuitansi ini dicetak secara digital oleh SIKUAT Al Uswah Terpadu.
              </p>
            </div>

            <div className="text-center space-y-3">
              <p className="text-[10px] text-slate-400 font-semibold">
                Surabaya,{" "}
                {new Date().toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <div
                className={`inline-block border-2 px-4 py-1.5 rounded-lg text-center shadow-inner ${
                  receiptData.status === "PAID"
                    ? "border-emerald-500/50 bg-emerald-500/10"
                    : "border-amber-500/50 bg-amber-500/10"
                }`}
              >
                <p
                  className={`text-xs font-black tracking-wider ${
                    receiptData.status === "PAID" ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  {receiptData.status === "PAID" ? "TERBAYAR LUNAS" : "CICILAN DITERIMA"}
                </p>
                <p className="text-[9px] text-slate-400 font-mono mt-0.5">
                  {methodInfo.type === "MIDTRANS" ? "GATEWAY ONLINE" : "KASIR SIKUAT"}
                </p>
              </div>
              <p className="text-xs font-extrabold text-white underline decoration-slate-600">
                {methodInfo.type === "MIDTRANS"
                  ? "Sistem Gateway Online (Terverifikasi)"
                  : cashierName || "Super Admin Yayasan"}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Bottom Buttons */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center gap-2.5 no-print">
          <button
            onClick={onPrintSingle}
            className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs"
            title="Cetak lembar kuitansi ini langsung"
          >
            <Printer className="w-4 h-4" /> Cetak Kwitansi Ini
          </button>
          <button
            onClick={onOpenPrintA4}
            className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white font-bold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs"
            title="Cetak format gabungan 4 kwitansi per lembar A4"
          >
            <Printer className="w-4 h-4" /> Format A4 (4-in-1)
          </button>
          <a
            href={whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs"
          >
            <MessageCircle className="w-4 h-4" /> WA Ortu
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl transition-all text-xs cursor-pointer"
          >
            Tutup
          </button>
        </div>
        </>
      )}
    </ModalDialog>
  );
}
