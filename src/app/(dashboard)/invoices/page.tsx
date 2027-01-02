import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { api } from "@/lib/api";
import { IS_PAYMENT_GATEWAY_MAINTENANCE } from "@/lib/paymentConfig";
import {
  Receipt,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Trash2,
  Check,
  Printer,
  X
} from "lucide-react";
import { printA4FourSlotReceipt } from "@/lib/receiptPrinter";
import { MONTHS, formatRupiah } from "@/lib/formatters";
import PaymentMethodModal from "@/components/PaymentMethodModal";
import ModalDialog from "@/components/ModalDialog";

interface Invoice {
  id: number;
  studentId: number;
  invoiceType: "SPP" | "FULLDAY" | "UANG_PENGEMBANGAN" | "UANG_PERALATAN" | "EKSTRAKURIKULER" | "DAFTAR_ULANG" | "SERAGAM" | "KEGIATAN" | "LAINNYA";
  month: number;
  year: number;
  baseAmount: number;
  discountApplied: number;
  amount: number;
  status: "PENDING" | "PARTIALLY_PAID" | "PAID" | "VOID";
  student: {
    studentNumber: string;
    name: string;
    className: string;
    schoolUnitId: number;
    parent: {
      name: string;
    };
  };
  transactions: {
    id: number;
    date: string;
    paymentMethod: string;
    amount: number;
    description: string;
    recordedById: number | null;
  }[];
}

const SCHOOL_UNITS = [
  { id: 1, name: "KB" },
  { id: 2, name: "RA" },
  { id: 3, name: "SD" },
  { id: 4, name: "TPA" },
];

export default function InvoicesPage() {
  const { user } = useAuthStore();
  const isUnitAdmin = user?.role === "UNIT_ADMIN";

  // Data States
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const defaultYear = String(new Date().getFullYear());

  // Draft Filter States (only applied when user clicks "Terapkan Filter")
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [schoolUnitId, setSchoolUnitId] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState(defaultYear);
  const [invoiceType, setInvoiceType] = useState("");

  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    status: "",
    schoolUnitId: "",
    month: "",
    year: defaultYear,
    invoiceType: "",
  });

  // Pagination States
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const limit = 20;

  const hasPendingFilterChanges =
    search.trim() !== appliedFilters.search ||
    status !== appliedFilters.status ||
    schoolUnitId !== appliedFilters.schoolUnitId ||
    month !== appliedFilters.month ||
    year !== appliedFilters.year ||
    invoiceType !== appliedFilters.invoiceType;

  const hasActiveFilters =
    Boolean(search.trim()) ||
    Boolean(status) ||
    Boolean(invoiceType) ||
    Boolean(schoolUnitId) ||
    Boolean(month) ||
    year !== defaultYear ||
    Boolean(appliedFilters.search) ||
    Boolean(appliedFilters.status) ||
    Boolean(appliedFilters.invoiceType) ||
    Boolean(appliedFilters.schoolUnitId) ||
    Boolean(appliedFilters.month) ||
    appliedFilters.year !== defaultYear;

  const fetchInvoices = async (filtersToUse = appliedFilters, pageToUse = page) => {
    setLoading(true);
    setError(null);
    try {
      const params: any = {
        page: pageToUse,
        limit,
        year: filtersToUse.year ? parseInt(filtersToUse.year) : undefined,
      };

      if (filtersToUse.search) params.search = filtersToUse.search;
      if (filtersToUse.status) params.status = filtersToUse.status;
      if (filtersToUse.invoiceType) params.invoiceType = filtersToUse.invoiceType;
      if (filtersToUse.month) params.month = parseInt(filtersToUse.month);

      if (isUnitAdmin) {
        params.schoolUnitId = user.schoolUnitId;
      } else if (filtersToUse.schoolUnitId) {
        params.schoolUnitId = parseInt(filtersToUse.schoolUnitId);
      }

      const response = await api.get("/invoices", { params });
      setInvoices(response.data.data || []);
      setTotalPages(response.data.pagination?.totalPages || 1);
      setTotalItems(response.data.pagination?.total || 0);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mengambil data tagihan");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nextFilters = {
      search: search.trim(),
      status,
      schoolUnitId,
      month,
      year,
      invoiceType,
    };
    const isSame =
      nextFilters.search === appliedFilters.search &&
      nextFilters.status === appliedFilters.status &&
      nextFilters.schoolUnitId === appliedFilters.schoolUnitId &&
      nextFilters.month === appliedFilters.month &&
      nextFilters.year === appliedFilters.year &&
      nextFilters.invoiceType === appliedFilters.invoiceType;

    if (isSame && page === 1) {
      fetchInvoices(nextFilters, 1);
    } else {
      setPage(1);
      setAppliedFilters(nextFilters);
    }
  };

  const handleResetFilters = () => {
    const resetState = {
      search: "",
      status: "",
      schoolUnitId: "",
      month: "",
      year: defaultYear,
      invoiceType: "",
    };
    setSearch("");
    setStatus("");
    setInvoiceType("");
    setSchoolUnitId("");
    setMonth("");
    setYear(defaultYear);
    setPage(1);
    setAppliedFilters(resetState);
  };

  const [syncLoading, setSyncLoading] = useState(false);
  const [payModalInvoice, setPayModalInvoice] = useState<Invoice | null>(null);
  const [payModalSubmitting, setPayModalSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleSyncPakasir = async () => {
    setSyncLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await api.post("/invoices/pakasir/sync");
      setSuccessMsg(res.data.message || "Sinkronisasi transaksi Pakasir berhasil");
      await fetchInvoices();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menyinkronkan status Pakasir");
    } finally {
      setSyncLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices(appliedFilters, page);
  }, [page, appliedFilters]);

  const handleUpdateStatus = async (id: number, targetStatus: "PAID" | "PENDING", paymentMethod: "CASH" | "TRANSFER" = "CASH") => {
    if (targetStatus === "PENDING") {
      if (!confirm("Apakah Anda yakin ingin membatalkan pelunasan tagihan ini?")) return;
    }

    setError(null);
    setSuccessMsg(null);
    try {
      await api.put(`/invoices/${id}/status`, { status: targetStatus, paymentMethod });
      setSuccessMsg(`Status tagihan berhasil diubah menjadi ${targetStatus === "PAID" ? `Lunas via ${paymentMethod === "TRANSFER" ? "Transfer Bank" : "Tunai"}` : "Belum Lunas"}`);
      fetchInvoices();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal memperbarui status tagihan");
    }
  };

  const handleConfirmPayMethod = async (method: "CASH" | "TRANSFER") => {
    if (!payModalInvoice) return;
    setPayModalSubmitting(true);
    try {
      await handleUpdateStatus(payModalInvoice.id, "PAID", method);
      setPayModalInvoice(null);
    } finally {
      setPayModalSubmitting(false);
    }
  };

  const handleDeleteInvoice = async (id: number) => {
    if (deletingId !== null) return;
    if (!confirm("Apakah Anda yakin ingin menghapus tagihan ini beserta semua transaksi kas terkait secara permanen?")) return;

    setError(null);
    setSuccessMsg(null);
    setDeletingId(id);
    try {
      await api.delete(`/invoices/${id}`);
      setSuccessMsg("Tagihan berhasil dihapus dari database");
      fetchInvoices();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menghapus tagihan");
    } finally {
      setDeletingId(null);
    }
  };

  const getUnitName = (unitId: number) => {
    return SCHOOL_UNITS.find((u) => u.id === unitId)?.name || `Unit ${unitId}`;
  };

  const getInvoiceTypeName = (type: string) => {
    if (type === "SPP") return "SPP Bulanan";
    if (type === "FULLDAY") return "Biaya Fullday Bulanan";
    if (type === "UANG_PENGEMBANGAN") return "Uang Pengembangan";
    if (type === "UANG_PERALATAN") return "Uang Peralatan";
    if (type === "EKSTRAKURIKULER") return "Uang Ekstrakurikuler";
    if (type === "DAFTAR_ULANG") return "Uang Daftar Ulang";
    if (type === "SERAGAM") return "Uang Seragam";
    return type;
  };

  // Print Selection Modal states
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [modalStudentInvoices, setModalStudentInvoices] = useState<Invoice[]>([]);
  const [modalSelectedKeys, setModalSelectedKeys] = useState<string[]>([]);
  const [modalStudentName, setModalStudentName] = useState("");
  const [modalStudent, setModalStudent] = useState<Invoice["student"] | null>(null);

  const openPrintModalForInvoice = async (inv: Invoice) => {
    setModalStudent(inv.student);
    setModalStudentName(inv.student?.name || "Siswa");
    try {
      const res = await api.get(`/invoices/student/${inv.student.studentNumber}?year=${inv.year}`);
      const apiStudent = res.data.student as Partial<Invoice["student"]> | undefined;
      const resolvedStudent: Invoice["student"] = apiStudent
        ? {
            ...inv.student,
            ...apiStudent,
            parent: apiStudent.parent ?? inv.student.parent,
          }
        : inv.student;

      const rawFetched: Invoice[] = Array.isArray(res.data.data) ? res.data.data : [];
      const fetchedInvs: Invoice[] = rawFetched.map((item) => ({
        ...item,
        student: item.student || resolvedStudent,
      }));

      const targetKey = `${inv.invoiceType}-${inv.month}-${inv.year}`;
      const hasTarget = fetchedInvs.some(
        (item) => `${item.invoiceType}-${item.month}-${item.year}` === targetKey
      );
      const normalizedInv: Invoice = { ...inv, student: resolvedStudent };
      const combinedInvs = hasTarget ? fetchedInvs : [normalizedInv, ...fetchedInvs];

      setModalStudent(resolvedStudent);
      setModalStudentName(resolvedStudent.name || inv.student?.name || "Siswa");
      setModalStudentInvoices(combinedInvs.length > 0 ? combinedInvs : [normalizedInv]);

      const keys: string[] = [targetKey];
      for (const item of combinedInvs) {
        const k = `${item.invoiceType}-${item.month}-${item.year}`;
        if (!keys.includes(k) && keys.length < 4) {
          keys.push(k);
        }
      }
      setModalSelectedKeys(keys);
    } catch {
      setModalStudentInvoices([inv]);
      setModalSelectedKeys([`${inv.invoiceType}-${inv.month}-${inv.year}`]);
    }
    setIsPrintModalOpen(true);
  };

  const handlePrintReceipt = (inv?: Invoice, customInvoices?: Invoice[]) => {
    let selectedFourInvoices: Invoice[] = [];
    if (customInvoices && customInvoices.length > 0) {
      selectedFourInvoices = customInvoices.slice(0, 4);
    } else if (inv) {
      const sameStudentInvoices = invoices.filter(
        (i) => i.studentId === inv.studentId && i.invoiceType === inv.invoiceType && i.year === inv.year
      );
      const currentMonth = inv.month || 7;
      const idx = sameStudentInvoices.findIndex((i) => i.month === currentMonth);
      if (idx !== -1) {
        const startIdx = Math.max(0, Math.min(idx, sameStudentInvoices.length - 4));
        selectedFourInvoices = sameStudentInvoices.slice(startIdx, startIdx + 4);
      }
      if (selectedFourInvoices.length === 0) {
        selectedFourInvoices = [inv];
      }
    }

    const fallbackStudent = modalStudent || inv?.student;
    const titleStudent =
      selectedFourInvoices[0]?.student?.name || fallbackStudent?.name || modalStudentName || "Siswa";
    const slotItems = selectedFourInvoices.map((itemInv) => {
      const student = itemInv.student || fallbackStudent;
      const studentNumber = student?.studentNumber || "-";
      const studentName = student?.name || modalStudentName || "Siswa";
      const parentName = student?.parent?.name || "Wali Siswa";
      const parentSignName = student?.parent?.name || "Wali Murid";
      const className = student?.className || "-";
      const unitName = student?.schoolUnitId ? getUnitName(student.schoolUnitId) : "-";

      const itemTx = itemInv.transactions && itemInv.transactions.length > 0 ? itemInv.transactions[0] : null;
      const isOnline =
        itemTx?.paymentMethod === "MIDTRANS" ||
        itemTx?.paymentMethod === "DOKU" ||
        (itemTx?.description && itemTx.description.toLowerCase().includes("online")) ||
        Boolean((itemInv as any).midtransOrderId);
      const itemMethod = isOnline
        ? "PORTAL ONLINE"
        : itemTx?.paymentMethod === "TRANSFER"
        ? "TRANSFER BANK"
        : "TUNAI LOKET";
      const itemDateStr = itemTx?.date
        ? new Date(itemTx.date).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })
        : "-";
      const periodDesc =
        itemInv.invoiceType === "SPP" || itemInv.invoiceType === "FULLDAY"
          ? `${getInvoiceTypeName(itemInv.invoiceType)} - Bulan ${MONTHS.find((m) => m.value === itemInv.month)?.name} ${itemInv.year}`
          : `${getInvoiceTypeName(itemInv.invoiceType)} - Tahun ${itemInv.year}`;

      return {
        receiptNo: `KW-${itemInv.id ?? "NEW"}-${studentNumber}`,
        dateStr: itemDateStr,
        isPaid: itemInv.status === "PAID",
        parentName,
        parentSignName,
        studentName,
        studentNumber,
        className,
        unitName,
        periodDesc,
        paymentMethodLabel: itemMethod,
        amount: itemInv.amount,
        cashierName: user?.name || "Admin Kasir",
      };
    });

    printA4FourSlotReceipt(`Kwitansi Pembayaran A4 (4-in-1) - ${titleStudent}`, slotItems);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <Receipt className="w-5 h-5 text-indigo-400" />
            Daftar Tagihan & Invoice Siswa
          </h1>
          <p className="text-slate-400 mt-1">
            Lihat, filter, dan kelola seluruh status pembayaran SPP/Uang Pengembangan siswa secara keseluruhan.
          </p>
        </div>
        <div className="self-start sm:self-center flex items-center gap-2">
          {!IS_PAYMENT_GATEWAY_MAINTENANCE && (
            <button
              onClick={handleSyncPakasir}
              disabled={syncLoading}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600/20 border border-indigo-500/40 rounded-lg text-indigo-300 hover:text-white hover:bg-indigo-600/40 transition-colors font-semibold cursor-pointer disabled:opacity-50"
              title="Sinkronkan status transaksi yang sudah berhasil di gateway Pakasir"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? "animate-spin text-indigo-400" : ""}`} />
              <span>{syncLoading ? "Menyinkronkan..." : "Sinkronkan Pakasir"}</span>
            </button>
          )}
          <button
            onClick={() => fetchInvoices()}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Alerts */}
      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-500/30 p-3 rounded-lg text-emerald-400"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 bg-red-950/40 border border-red-500/30 p-3 rounded-lg text-red-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Card */}
      <form
        onSubmit={handleApplyFilters}
        className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl space-y-4 backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2 text-slate-400 font-semibold border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-indigo-400" />
            <span className="text-white">Filter Invoice</span>
          </div>
          {hasPendingFilterChanges && (
            <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full">
              Perubahan belum diterapkan
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {/* Search bar */}
          <div className="space-y-1.5">
            <label htmlFor="inv-filter-search" className="font-semibold text-slate-400 block">
              Cari Siswa
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-650" aria-hidden="true" />
              <input
                id="inv-filter-search"
                type="search"
                enterKeyHint="search"
                placeholder="Nama / NIS..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white pl-9 pr-4 py-2 rounded-lg focus:outline-none focus:border-indigo-500 placeholder:text-slate-700"
              />
            </div>
          </div>

          {/* Invoice Type selection */}
          <div className="space-y-1.5">
            <label htmlFor="inv-filter-type" className="font-semibold text-slate-400 block">
              Jenis Tagihan
            </label>
            <select
              id="inv-filter-type"
              value={invoiceType}
              onChange={(e) => setInvoiceType(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="">Semua Jenis</option>
              <option value="SPP">SPP Bulanan</option>
              <option value="UANG_PENGEMBANGAN">Uang Pengembangan</option>
              <option value="EKSTRAKURIKULER">Ekstrakurikuler</option>
              <option value="DAFTAR_ULANG">Daftar Ulang</option>
              <option value="UANG_PERALATAN">Uang Peralatan</option>
              <option value="SERAGAM">Uang Seragam</option>
              <option value="FULLDAY">Fullday</option>
            </select>
          </div>

          {/* Unit selection */}
          {!isUnitAdmin && (
            <div className="space-y-1.5">
              <label htmlFor="inv-filter-unit" className="font-semibold text-slate-400 block">
                Unit Sekolah
              </label>
              <select
                id="inv-filter-unit"
                value={schoolUnitId}
                onChange={(e) => setSchoolUnitId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Semua Unit</option>
                {SCHOOL_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Month Selection */}
          <div className="space-y-1.5">
            <label htmlFor="inv-filter-month" className="font-semibold text-slate-400 block">
              Bulan
            </label>
            <select
              id="inv-filter-month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="">Semua Bulan</option>
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Year field */}
          <div className="space-y-1.5">
            <label htmlFor="inv-filter-year" className="font-semibold text-slate-400 block">
              Tahun Kalender
            </label>
            <input
              id="inv-filter-year"
              type="number"
              inputMode="numeric"
              min="2000"
              max="9999"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Status Selection */}
          <div className="space-y-1.5">
            <label htmlFor="inv-filter-status" className="font-semibold text-slate-400 block">
              Status Bayar
            </label>
            <select
              id="inv-filter-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="">Semua Status</option>
              <option value="PAID">Lunas</option>
              <option value="PENDING">Belum Lunas</option>
            </select>
          </div>
        </div>

        {/* Apply & Reset actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
          <span className="text-[11px] text-slate-500">
            Pilih kombinasi filter yang diinginkan lalu klik Terapkan Filter.
          </span>
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Reset Filter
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

      {/* Invoice List Table */}
      <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="invoices-table-caption"
          className="overflow-x-auto"
        >
          {loading ? (
            <div role="status" className="p-12 text-center text-slate-500 animate-pulse">
              Memuat data tagihan...
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              Tidak ada data invoice tagihan yang terdaftar.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <caption id="invoices-table-caption" className="visually-hidden">
                Daftar tagihan dan invoice siswa
              </caption>
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-950/30 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  <th scope="col" className="px-6 py-4">Siswa / NIS</th>
                  <th scope="col" className="px-6 py-4">Kelas & Unit</th>
                  <th scope="col" className="px-6 py-4">Jenis Tagihan</th>
                  <th scope="col" className="px-6 py-4">Periode</th>
                  <th scope="col" className="px-6 py-4 text-right">Nominal Tagihan</th>
                  <th scope="col" className="px-6 py-4 text-center">Bayar Via</th>
                  <th scope="col" className="px-6 py-4 text-center">Status</th>
                  <th scope="col" className="px-6 py-4 text-center">Aksi Administrasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-slate-350">
                {invoices.map((inv) => {
                  const isPaid = inv.status === "PAID";
                  const rawMethod = inv.transactions && inv.transactions.length > 0
                    ? inv.transactions[0].paymentMethod
                    : "-";
                  const methodUsed = rawMethod.toUpperCase() === "MIDTRANS" ? "QRIS" : rawMethod;

                  return (
                    <tr key={inv.id} className="hover:bg-slate-800/10 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-white text-xs">{inv.student.name}</span>
                          <span className="font-mono text-[10px] text-slate-500 mt-0.5">{inv.student.studentNumber}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-300">Kelas {inv.student.className}</span>
                          <span className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Unit {getUnitName(inv.student.schoolUnitId)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          inv.invoiceType === "SPP"
                            ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                            : inv.invoiceType === "FULLDAY"
                            ? "bg-sky-500/10 text-sky-400 border-sky-500/20"
                            : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                        }`}>
                          {getInvoiceTypeName(inv.invoiceType)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {inv.invoiceType === "SPP" || inv.invoiceType === "FULLDAY"
                          ? `${MONTHS.find((m) => m.value === inv.month)?.name} ${inv.year}`
                          : `Tahun ${inv.year}`}
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-bold text-slate-200">
                        {formatRupiah(inv.amount)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {isPaid ? (
                          <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded">
                            {methodUsed}
                          </span>
                        ) : (
                          <span className="text-slate-600">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          isPaid
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            : "bg-red-500/10 text-red-400 border border-red-500/20"
                        }`}>
                          {isPaid ? "Lunas" : "Belum Lunas"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {!isPaid ? (
                            <>
                              <button
                                onClick={() => setPayModalInvoice(inv)}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer flex items-center gap-1"
                                title="Tandai tagihan sebagai lunas"
                              >
                                <Check className="w-3 h-3" /> Set Lunas
                              </button>
                              <button
                                onClick={() => handleDeleteInvoice(inv.id)}
                                className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer flex items-center gap-1"
                                title="Hapus tagihan dan log transaksi secara permanen"
                              >
                                <Trash2 className="w-3 h-3" /> Hapus
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => openPrintModalForInvoice(inv)}
                                className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer flex items-center gap-1"
                                title="Pilih dan cetak kwitansi A4"
                              >
                                <Printer className="w-3 h-3" /> Kwitansi
                              </button>
                              <button
                                onClick={() => handleUpdateStatus(inv.id, "PENDING")}
                                className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer flex items-center gap-1"
                                title="Kembalikan status tagihan menjadi belum lunas"
                              >
                                <XCircle className="w-3 h-3" /> Set Belum Lunas
                              </button>
                              <button
                                onClick={() => handleDeleteInvoice(inv.id)}
                                className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer flex items-center gap-1"
                                title="Hapus tagihan dan log transaksi secara permanen"
                              >
                                <Trash2 className="w-3 h-3" /> Hapus
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-6 py-4 bg-slate-950/30 border-t border-slate-800/80 flex items-center justify-between">
            <span className="text-slate-400">
              Total {totalItems} tagihan • Halaman {page} dari {totalPages}
            </span>
            <div className="inline-flex gap-2">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 bg-slate-850 hover:bg-slate-800 text-slate-350 rounded-lg disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Halaman berikutnya"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-1.5 bg-slate-850 hover:bg-slate-800 text-slate-350 rounded-lg disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Selection Kwitansi A4 */}
      <ModalDialog
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        ariaLabelledBy="invoices-print-modal-title"
        dialogClassName="w-full max-w-lg"
        panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative space-y-4 text-xs text-slate-100 animate-scale-up"
      >
        <button
          type="button"
          onClick={() => setIsPrintModalOpen(false)}
          aria-label="Tutup dialog pilih kwitansi"
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <h2 id="invoices-print-modal-title" className="text-base font-bold text-white flex items-center gap-2 pr-6">
          <Printer className="w-5 h-5 text-indigo-400" aria-hidden="true" />
          Pilih Kwitansi untuk Cetak A4 (Maksimal 4)
        </h2>
            <p className="text-xs text-slate-400">
              Centang hingga 4 tagihan/bulan milik <b>{modalStudentName}</b> yang ingin dicetak bersama dalam 1 lembar kertas A4:
            </p>

            <div className="max-h-60 overflow-y-auto space-y-2 border border-slate-800 p-3 rounded-xl bg-slate-950">
              {modalStudentInvoices.map((inv) => {
                const key = `${inv.invoiceType}-${inv.month}-${inv.year}`;
                const isChecked = modalSelectedKeys.includes(key);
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
                        onChange={() => {
                          if (isChecked) {
                            setModalSelectedKeys(modalSelectedKeys.filter((k) => k !== key));
                          } else {
                            if (modalSelectedKeys.length >= 4) {
                              alert("Maksimal 4 kwitansi dalam 1 lembar kertas A4");
                              return;
                            }
                            setModalSelectedKeys([...modalSelectedKeys, key]);
                          }
                        }}
                        className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                      />
                      <div>
                        <p className="font-bold text-white">
                          {getInvoiceTypeName(inv.invoiceType)} - {inv.invoiceType === "SPP" || inv.invoiceType === "FULLDAY" ? `${MONTHS.find(m => m.value === inv.month)?.name} ${inv.year}` : `Tahun ${inv.year}`}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          Nominal: {formatRupiah(inv.amount)} | Status: <span className={inv.status === "PAID" ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}>{inv.status === "PAID" ? "LUNAS" : "BELUM LUNAS"}</span>
                        </p>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <span className="text-xs text-indigo-400 font-semibold">
                {modalSelectedKeys.length} / 4 kwitansi terpilih
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-lg transition-all text-xs cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (modalSelectedKeys.length === 0) {
                      alert("Pilih minimal 1 kwitansi untuk dicetak");
                      return;
                    }
                    const targetInvs = modalStudentInvoices.filter((i) =>
                      modalSelectedKeys.includes(`${i.invoiceType}-${i.month}-${i.year}`)
                    );
                    setIsPrintModalOpen(false);
                    handlePrintReceipt(targetInvs[0], targetInvs);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-md transition-all text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" /> Cetak Lembar A4 ({modalSelectedKeys.length})
                </button>
              </div>
            </div>
      </ModalDialog>

      <PaymentMethodModal
        isOpen={Boolean(payModalInvoice)}
        title="Konfirmasi Pelunasan Tagihan"
        subtitle={
          payModalInvoice
            ? `Pilih metode pembayaran untuk melunasi ${getInvoiceTypeName(payModalInvoice.invoiceType)} atas nama ${payModalInvoice.student.name}. Klik Batal jika tidak ingin memproses.`
            : undefined
        }
        amountText={payModalInvoice ? formatRupiah(payModalInvoice.amount) : undefined}
        loading={payModalSubmitting}
        onSelect={handleConfirmPayMethod}
        onCancel={() => setPayModalInvoice(null)}
      />
    </div>
  );
}
