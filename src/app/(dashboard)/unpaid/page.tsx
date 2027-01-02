import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { api } from "@/lib/api";
import { exportToCsv } from "@/lib/csvExporter";
import { MONTHS, formatRupiah, getMonthName } from "@/lib/formatters";
import {
  AlertCircle,
  Calendar,
  Filter,
  Users,
  DollarSign,
  MessageCircle,
  FileSpreadsheet,
  CheckCircle2,
  TrendingDown,
  Layers,
  Sparkles
} from "lucide-react";
import { SCHOOL_UNITS, ALL_PRESET_CLASSES, getClassesByUnitId } from "@/lib/classConstants";

interface UnpaidStudent {
  id: number;
  studentNumber: string;
  name: string;
  className: string;
  schoolUnitId: number;
  schoolUnitName: string;
  parentName: string;
  parentPhoneNumber: string;
  parentEmail: string | null;
  invoiceType?: string;
  baseAmount?: number;
  discountApplied?: number;
  totalAmount?: number;
  paidAmount?: number;
  unpaidAmount?: number;
  status?: string;
  unpaidMonths: {
    month: number;
    status: string;
    totalAmount: number;
    unpaidAmount: number;
  }[];
  totalUnpaidAmount: number;
  totalUnpaidCount: number;
}

const INVOICE_TYPES = [
  { value: "SPP", label: "SPP Bulanan" },
  { value: "UANG_PENGEMBANGAN", label: "Uang Pengembangan" },
  { value: "EKSTRAKURIKULER", label: "Ekstrakurikuler" },
  { value: "DAFTAR_ULANG", label: "Daftar Ulang" },
  { value: "UANG_PERALATAN", label: "Uang Peralatan" },
  { value: "SERAGAM", label: "Uang Seragam" },
  { value: "FULLDAY", label: "Fullday Bulanan" },
];

export default function UnpaidPage() {
  const { user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const [unpaidData, setUnpaidData] = useState<UnpaidStudent[]>([]);
  const [summary, setSummary] = useState({
    grandTotalUnpaidAmount: 0,
    grandTotalUnpaidMonthsCount: 0,
    totalStudentsCount: 0,
    totalStudentsUnpaidCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const defaultYear = new Date().getFullYear();
  const defaultMonth = new Date().getMonth() + 1;
  const initialUnitFromUrl = searchParams.get("schoolUnitId") || "all";
  const initialClassFromUrl = searchParams.get("className") || "";

  // Draft Filter States (only applied when user clicks "Terapkan Filter")
  const [filterInvoiceType, setFilterInvoiceType] = useState<string>("SPP");
  const [filterYear, setFilterYear] = useState<number>(defaultYear);
  const [filterMonth, setFilterMonth] = useState<number>(defaultMonth);
  const [filterUnitId, setFilterUnitId] = useState<string>(initialUnitFromUrl);
  const [filterClass, setFilterClass] = useState<string>(initialClassFromUrl);

  const [appliedFilters, setAppliedFilters] = useState({
    invoiceType: "SPP",
    year: defaultYear,
    month: defaultMonth,
    unitId: initialUnitFromUrl,
    className: initialClassFromUrl,
  });

  const isUnitAdmin = user?.role === "UNIT_ADMIN";
  const isWaliKelas = user?.role === "WALI_KELAS";

  const isDraftMonthlyType = filterInvoiceType === "SPP" || filterInvoiceType === "FULLDAY";
  const isAppliedMonthlyType =
    appliedFilters.invoiceType === "SPP" || appliedFilters.invoiceType === "FULLDAY";

  const hasPendingFilterChanges =
    filterInvoiceType !== appliedFilters.invoiceType ||
    filterYear !== appliedFilters.year ||
    (isDraftMonthlyType && filterMonth !== appliedFilters.month) ||
    filterUnitId !== appliedFilters.unitId ||
    filterClass !== appliedFilters.className;

  const hasNonDefaultFilters =
    filterInvoiceType !== "SPP" ||
    filterYear !== defaultYear ||
    filterMonth !== defaultMonth ||
    filterUnitId !== "all" ||
    Boolean(filterClass) ||
    appliedFilters.invoiceType !== "SPP" ||
    appliedFilters.year !== defaultYear ||
    appliedFilters.month !== defaultMonth ||
    appliedFilters.unitId !== "all" ||
    Boolean(appliedFilters.className);

  // Sync both draft & applied filters when deep-linked via URL searchParams (e.g. from /class-recap)
  useEffect(() => {
    const qUnitId = searchParams.get("schoolUnitId");
    const qClassName = searchParams.get("className");
    if (qUnitId || qClassName) {
      const nextUnit = qUnitId || "all";
      const nextClass = qClassName || "";
      setFilterUnitId(nextUnit);
      setFilterClass(nextClass);
      setAppliedFilters((prev) => ({
        ...prev,
        unitId: nextUnit,
        className: nextClass,
      }));
    }
  }, [searchParams]);

  const fetchUnpaidInvoices = async (filtersToUse = appliedFilters) => {
    setLoading(true);
    setError(null);
    try {
      const isMonthly =
        filtersToUse.invoiceType === "SPP" || filtersToUse.invoiceType === "FULLDAY";
      const params: any = {
        invoiceType: filtersToUse.invoiceType,
        year: filtersToUse.year,
      };

      if (isMonthly) {
        params.upToMonth = filtersToUse.month;
      }

      // Role boundary constraints passed as query params
      if (isWaliKelas) {
        params.schoolUnitId = user?.schoolUnitId;
        params.className = user?.className;
      } else if (isUnitAdmin) {
        params.schoolUnitId = user?.schoolUnitId;
        if (filtersToUse.className.trim()) params.className = filtersToUse.className.trim();
      } else {
        if (filtersToUse.unitId !== "all") params.schoolUnitId = Number(filtersToUse.unitId);
        if (filtersToUse.className.trim()) params.className = filtersToUse.className.trim();
      }

      const response = await api.get("/invoices/unpaid", { params });
      setUnpaidData(response.data.data.unpaidList || []);
      setSummary(response.data.data.summary || {
        grandTotalUnpaidAmount: 0,
        grandTotalUnpaidMonthsCount: 0,
        totalStudentsCount: 0,
        totalStudentsUnpaidCount: 0,
      });
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mengambil daftar tunggakan siswa");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnpaidInvoices(appliedFilters);
  }, [appliedFilters]);

  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nextFilters = {
      invoiceType: filterInvoiceType,
      year: filterYear,
      month: filterMonth,
      unitId: filterUnitId,
      className: filterClass,
    };
    const isSame =
      nextFilters.invoiceType === appliedFilters.invoiceType &&
      nextFilters.year === appliedFilters.year &&
      nextFilters.month === appliedFilters.month &&
      nextFilters.unitId === appliedFilters.unitId &&
      nextFilters.className === appliedFilters.className;

    if (isSame) {
      fetchUnpaidInvoices(nextFilters);
    } else {
      setAppliedFilters(nextFilters);
    }
  };

  const handleResetFilters = () => {
    const resetState = {
      invoiceType: "SPP",
      year: defaultYear,
      month: defaultMonth,
      unitId: "all",
      className: "",
    };
    setFilterInvoiceType("SPP");
    setFilterYear(defaultYear);
    setFilterMonth(defaultMonth);
    setFilterUnitId("all");
    setFilterClass("");
    setAppliedFilters(resetState);
  };

  const getInvoiceTypeLabel = (val: string) => {
    return INVOICE_TYPES.find((t) => t.value === val)?.label || val;
  };

  const getValidWhatsAppPhone = (raw?: string | null): string | null => {
    if (!raw) return null;
    let digits = raw.trim().replace(/[^0-9]/g, "");
    if (digits.startsWith("0")) {
      digits = "62" + digits.slice(1);
    }
    return digits.length >= 9 ? digits : null;
  };

  // WhatsApp reminder message builder
  const handleSendReminder = (student: UnpaidStudent) => {
    const formattedPhone = getValidWhatsAppPhone(student.parentPhoneNumber);
    if (!formattedPhone) {
      alert(`Nomor WhatsApp wali untuk ${student.name} belum tersedia atau tidak valid.`);
      return;
    }

    const typeLabel = getInvoiceTypeLabel(student.invoiceType || appliedFilters.invoiceType);
    let messageText = "";

    if (isAppliedMonthlyType) {
      const monthsText = student.unpaidMonths
        .map((item) => `${getMonthName(item.month)} ${appliedFilters.year}`)
        .join(", ");

      messageText = `Halo Bapak/Ibu ${student.parentName},

Mengingatkan kembali perihal tagihan *${typeLabel}* sekolah putra/putri Anda yang bernama *${student.name}* (Kelas ${student.className} - Unit ${student.schoolUnitName}).

Saat ini terdapat tunggakan ${typeLabel} untuk periode *${monthsText}* dengan total tagihan sebesar *${formatRupiah(student.totalUnpaidAmount)}*.

Pembayaran dapat segera diselesaikan di loket administrasi sekolah secara tunai, atau melalui transfer bank online. Jika Bapak/Ibu memerlukan kelonggaran waktu atau informasi detail, silakan hubungi bendahara sekolah.

Terima kasih atas perhatian dan kerja samanya.
_Sistem Keuangan Sekolah_`;
    } else {
      const totalAmountVal = student.totalAmount || student.totalUnpaidAmount;
      const paidVal = student.paidAmount || 0;
      const remainingVal = student.totalUnpaidAmount;

      const rincianText = paidVal > 0
        ? `• Total Biaya: *${formatRupiah(totalAmountVal)}*\n• Sudah Dibayar: *${formatRupiah(paidVal)}*\n• Sisa Tunggakan: *${formatRupiah(remainingVal)}*`
        : `• Total Tagihan: *${formatRupiah(remainingVal)}*`;

      messageText = `Halo Bapak/Ibu ${student.parentName},

Mengingatkan kembali perihal tagihan *${typeLabel}* putra/putri Anda yang bernama *${student.name}* (Kelas ${student.className} - Unit ${student.schoolUnitName}) Tahun ${appliedFilters.year}.

Rincian status pembayaran:
${rincianText}

Pembayaran dapat segera diselesaikan di loket administrasi sekolah secara tunai atau melalui transfer online. Jika Bapak/Ibu membutuhkan informasi mengenai cicilan atau konfirmasi pembayaran, silakan hubungi pihak sekolah.

Terima kasih atas perhatian dan kerja samanya.
_Sistem Keuangan Sekolah_`;
    }

    const encodedText = encodeURIComponent(messageText);
    const waUrl = `https://wa.me/${formattedPhone}?text=${encodedText}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  // Client-side CSV export for unpaid list
  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: any[][] = [];

    const typeLabel = getInvoiceTypeLabel(appliedFilters.invoiceType);

    if (isAppliedMonthlyType) {
      headers = ["NIS", "Nama Siswa", "Kelas", "Unit", "Jenis Tagihan", "Nama Wali", "No HP Wali", "Bulan Menunggak", "Total Tunggakan"];
      rows = unpaidData.map((s) => [
        s.studentNumber,
        s.name,
        s.className,
        s.schoolUnitName,
        typeLabel,
        s.parentName,
        s.parentPhoneNumber,
        s.unpaidMonths.map((item) => getMonthName(item.month)).join(" | "),
        s.totalUnpaidAmount,
      ]);
    } else {
      headers = ["NIS", "Nama Siswa", "Kelas", "Unit", "Jenis Tagihan", "Nama Wali", "No HP Wali", "Total Biaya", "Sudah Terbayar", "Sisa Tunggakan", "Status"];
      rows = unpaidData.map((s) => [
        s.studentNumber,
        s.name,
        s.className,
        s.schoolUnitName,
        typeLabel,
        s.parentName,
        s.parentPhoneNumber,
        s.totalAmount || s.totalUnpaidAmount,
        s.paidAmount || 0,
        s.totalUnpaidAmount,
        s.status === "PARTIALLY_PAID" ? "Dicicil Sebagian" : "Belum Bayar",
      ]);
    }

    exportToCsv(
      `Daftar_Tunggakan_${appliedFilters.invoiceType}_${new Date().toISOString().split("T")[0]}.csv`,
      headers,
      rows
    );
  };

  return (
    <div className="space-y-6 relative text-xs pb-12">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-indigo-400" />
            Laporan Tunggakan Biaya Sekolah (Belum Bayar)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Data rekap siswa yang belum melunasi tagihan {getInvoiceTypeLabel(appliedFilters.invoiceType)}, rincian cicilan, serta pengiriman WhatsApp pengingat otomatis.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          disabled={unpaidData.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
          Export Daftar Tunggakan ({getInvoiceTypeLabel(appliedFilters.invoiceType)})
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 bg-red-950/40 border border-red-500/30 p-3 rounded-lg text-xs text-red-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Analytics Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900/40 border border-slate-850 p-4 rounded-xl flex items-center justify-between backdrop-blur-md">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase">Total Nominal Tunggakan</p>
            <p className="text-lg font-black text-rose-400 tracking-tight">{formatRupiah(summary.grandTotalUnpaidAmount)}</p>
          </div>
          <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900/40 border border-slate-850 p-4 rounded-xl flex items-center justify-between backdrop-blur-md">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase">Siswa Menunggak</p>
            <p className="text-lg font-black text-white tracking-tight">
              {summary.totalStudentsUnpaidCount} <span className="text-xs text-slate-500 font-normal">/ {summary.totalStudentsCount} siswa</span>
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-800 text-slate-400">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-slate-900/40 border border-slate-850 p-4 rounded-xl flex items-center justify-between backdrop-blur-md">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase">
              {isAppliedMonthlyType ? "Total Bulan Tunggakan" : "Jenis Tagihan"}
            </p>
            <p className="text-lg font-black text-amber-400 tracking-tight">
              {isAppliedMonthlyType ? `${summary.grandTotalUnpaidMonthsCount} bulan` : getInvoiceTypeLabel(appliedFilters.invoiceType)}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
            {isAppliedMonthlyType ? <Calendar className="w-5 h-5" /> : <Layers className="w-5 h-5" />}
          </div>
        </div>

        <div className="bg-slate-900/40 border border-slate-850 p-4 rounded-xl flex items-center justify-between backdrop-blur-md">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase">Tingkat Kelunasan</p>
            <p className="text-lg font-black text-emerald-400 tracking-tight">
              {summary.totalStudentsCount > 0
                ? Math.max(0, Math.round(((summary.totalStudentsCount - summary.totalStudentsUnpaidCount) / summary.totalStudentsCount) * 100))
                : 0}%
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Period Selection Box */}
      <form
        onSubmit={handleApplyFilters}
        className="bg-slate-900/40 border border-slate-800/80 p-4 rounded-xl space-y-3 backdrop-blur-md"
      >
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          {/* Period and Type selection filters */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* Jenis Tagihan Dropdown */}
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
              <label htmlFor="unpaid-filter-type" className="text-[11px] text-slate-300 font-semibold">
                Jenis Tagihan:
              </label>
            </div>

            <select
              id="unpaid-filter-type"
              value={filterInvoiceType}
              onChange={(e) => setFilterInvoiceType(e.target.value)}
              className="bg-indigo-950/40 border border-indigo-500/40 text-indigo-300 font-semibold px-3 py-1.5 rounded-lg text-[11px] focus:outline-none focus:border-indigo-400 transition-colors cursor-pointer"
            >
              {INVOICE_TYPES.map((t) => (
                <option key={t.value} value={t.value} className="bg-slate-900 text-white">
                  {t.label}
                </option>
              ))}
            </select>

            {/* Month selector only for monthly bills (SPP / Fullday) */}
            {isDraftMonthlyType ? (
              <div className="flex items-center gap-2">
                <label htmlFor="unpaid-filter-month" className="text-[11px] text-slate-400">
                  Hingga:
                </label>
                <select
                  id="unpaid-filter-month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(Number(e.target.value))}
                  className="bg-slate-950 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg text-[11px] focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 bg-slate-800/40 px-2.5 py-1 rounded-md border border-slate-800">
                <Sparkles className="w-3 h-3 text-amber-400" aria-hidden="true" />
                <span>Tagihan Berkala / Tahunan</span>
              </div>
            )}

            {/* Year selector */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="unpaid-filter-year" className="text-[11px] text-slate-400">
                Tahun:
              </label>
              <input
                id="unpaid-filter-year"
                type="number"
                inputMode="numeric"
                min="2000"
                max="9999"
                value={filterYear}
                onChange={(e) => setFilterYear(Number(e.target.value))}
                className="bg-slate-950 border border-slate-800 text-slate-350 px-2 py-1.5 rounded-lg text-[11px] w-20 text-center focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
          </div>

          {/* School unit / class filters */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-end">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span className="text-[11px] text-slate-400">Filter Data:</span>
            </div>

            {/* Unit selection (Hidden for unit admin & homeroom teachers) */}
            {!isUnitAdmin && !isWaliKelas && (
              <select
                aria-label="Filter unit sekolah"
                value={filterUnitId}
                onChange={(e) => {
                  setFilterUnitId(e.target.value);
                  setFilterClass(""); // Reset class when unit changes
                }}
                className="bg-slate-950 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg text-[11px] focus:outline-none focus:border-indigo-500 transition-colors"
              >
                <option value="all">Semua Unit</option>
                {SCHOOL_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.name}
                  </option>
                ))}
              </select>
            )}

            {/* Class query dropdown (Hidden for Homeroom teacher bimbingan) */}
            {!isWaliKelas && (
              <select
                aria-label="Filter kelas"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-white px-3 py-1.5 rounded-lg text-[11px] focus:outline-none focus:border-indigo-500 transition-colors max-w-[180px]"
              >
                <option value="">Semua Kelas</option>
                {(isUnitAdmin && user?.schoolUnitId
                  ? getClassesByUnitId(user.schoolUnitId)
                  : filterUnitId !== "all"
                  ? getClassesByUnitId(Number(filterUnitId))
                  : ALL_PRESET_CLASSES
                ).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Apply & Reset actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
          <span className="text-[11px] text-slate-500">
            {hasPendingFilterChanges ? (
              <span className="text-amber-400 font-medium">
                Perubahan filter belum diterapkan — klik Terapkan Filter untuk menganalisis data.
              </span>
            ) : (
              "Ubah jenis tagihan, periode, atau unit/kelas lalu klik Terapkan Filter."
            )}
          </span>
          <div className="flex items-center gap-2">
            {hasNonDefaultFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 ${
                hasPendingFilterChanges
                  ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 ring-2 ring-indigo-400/40"
                  : "bg-indigo-600/80 hover:bg-indigo-600 text-white"
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Terapkan Filter
            </button>
          </div>
        </div>
      </form>

      {/* Main Unpaid Debts Table */}
      <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="unpaid-table-caption"
          className="overflow-x-auto"
        >
          {loading ? (
            <div role="status" className="p-12 text-center text-slate-500 animate-pulse">
              Menganalisis data tunggakan siswa untuk {getInvoiceTypeLabel(appliedFilters.invoiceType)}...
            </div>
          ) : unpaidData.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              Luar biasa! Tidak ada data tunggakan {getInvoiceTypeLabel(appliedFilters.invoiceType)} ditemukan untuk periode filter ini.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <caption id="unpaid-table-caption" className="visually-hidden">
                Daftar tunggakan siswa untuk {getInvoiceTypeLabel(appliedFilters.invoiceType)}
              </caption>
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-950/30 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  <th scope="col" className="px-6 py-4">NIS</th>
                  <th scope="col" className="px-6 py-4">Nama Siswa</th>
                  <th scope="col" className="px-6 py-4">Unit / Kelas</th>
                  {isAppliedMonthlyType ? (
                    <>
                      <th scope="col" className="px-6 py-4">Bulan Menunggak</th>
                      <th scope="col" className="px-6 py-4">Total Tunggakan</th>
                    </>
                  ) : (
                    <>
                      <th scope="col" className="px-6 py-4">Total Biaya</th>
                      <th scope="col" className="px-6 py-4">Sudah Terbayar</th>
                      <th scope="col" className="px-6 py-4">Sisa Tunggakan</th>
                      <th scope="col" className="px-6 py-4">Status</th>
                    </>
                  )}
                  <th scope="col" className="px-6 py-4">Wali Murid</th>
                  <th scope="col" className="px-6 py-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-[11px] text-slate-350">
                {unpaidData.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-slate-800/10 transition-colors"
                  >
                    <td className="px-6 py-4 font-mono font-medium text-slate-450">
                      {student.studentNumber}
                    </td>
                    <td className="px-6 py-4 font-bold text-white">
                      {student.name}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-1.5 items-center">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-indigo-500/10 text-indigo-400 border border-indigo-500/15">
                          {student.schoolUnitName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          Kelas {student.className}
                        </span>
                      </div>
                    </td>

                    {isAppliedMonthlyType ? (
                      <>
                        <td className="px-6 py-4 max-w-xs">
                          <div className="flex flex-wrap gap-1">
                            {student.unpaidMonths.map((item) => (
                              <span
                                key={item.month}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${
                                  item.status === "PARTIALLY_PAID"
                                    ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                    : "bg-red-500/10 text-red-400 border-red-500/20"
                                }`}
                                title={item.status === "PARTIALLY_PAID" ? "Telah dicicil sebagian" : "Belum dibayar"}
                              >
                                {getMonthName(item.month)} {item.status === "PARTIALLY_PAID" ? " (Parsial)" : ""}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4 font-extrabold text-rose-400 font-mono">
                          {formatRupiah(student.totalUnpaidAmount)}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-6 py-4 font-mono font-semibold text-slate-300">
                          {formatRupiah(student.totalAmount || student.totalUnpaidAmount)}
                        </td>
                        <td className="px-6 py-4 font-mono font-semibold text-emerald-400">
                          {formatRupiah(student.paidAmount || 0)}
                        </td>
                        <td className="px-6 py-4 font-mono font-extrabold text-rose-400">
                          {formatRupiah(student.totalUnpaidAmount)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              student.status === "PARTIALLY_PAID"
                                ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                            }`}
                          >
                            {student.status === "PARTIALLY_PAID" ? "Dicicil Sebagian" : "Belum Bayar"}
                          </span>
                        </td>
                      </>
                    )}

                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-300">{student.parentName}</span>
                        <span className="text-[10px] text-slate-500 font-mono mt-0.5">{student.parentPhoneNumber}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {(() => {
                        const hasValidWa = Boolean(getValidWhatsAppPhone(student.parentPhoneNumber));
                        return (
                          <button
                            onClick={() => handleSendReminder(student)}
                            disabled={!hasValidWa}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold shadow-md shadow-emerald-500/10 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={
                              hasValidWa
                                ? "Kirim pengingat tagihan WhatsApp"
                                : "Nomor HP wali belum tersedia atau tidak valid"
                            }
                          >
                            <MessageCircle className="w-3.5 h-3.5 fill-white/10" />
                            <span>Kirim WA</span>
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
