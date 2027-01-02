import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { api } from "@/lib/api";
import { exportToCsv } from "@/lib/csvExporter";
import ModalDialog from "@/components/ModalDialog";
import { formatRupiah } from "@/lib/formatters";
import {
  DatePeriodMode,
  formatPeriodHeading,
  getPaginationLabels,
  getPeriodRange,
  getWibTodayYmd,
  isCurrentPeriod,
  shiftPeriodRange,
} from "@/lib/datePagination";
import {
  Plus,
  BookOpen,
  ArrowDownCircle,
  ArrowUpCircle,
  Wallet,
  AlertCircle,
  X,
  CheckCircle2,
  Calendar,
  Filter,
  FileSpreadsheet,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

type PaymentMethod = "CASH" | "TRANSFER" | "MIDTRANS" | "DOKU";

interface Transaction {
  id: number;
  date: string;
  type: "INCOME" | "EXPENSE";
  categoryId: number;
  invoiceId: number | null;
  paymentMethod: PaymentMethod;
  amount: number;
  description: string | null;
  schoolUnitId: number;
  recordedById: number | null;
  category: {
    name: string;
  };
  recordedBy?: {
    name: string;
  } | null;
}

interface TransactionFilters {
  periodMode: DatePeriodMode;
  anchorDate: string;
  startDate: string;
  endDate: string;
  unitId: string;
  type: string;
  categoryId: string;
  method: string;
}

interface Category {
  id: number;
  name: string;
  type: "INCOME" | "EXPENSE";
  schoolUnitId: number | null;
}

const SCHOOL_UNITS = [
  { id: 1, name: "KB" },
  { id: 2, name: "RA" },
  { id: 3, name: "SD" },
  { id: 4, name: "TPA" },
];

const PERIOD_PRESETS: Array<{ mode: DatePeriodMode; label: string }> = [
  { mode: "day", label: "Hari Ini" },
  { mode: "week", label: "Minggu Ini" },
  { mode: "month", label: "Bulan Ini" },
  { mode: "custom", label: "Kustom" },
];

function createDefaultFilters(todayYmd: string = getWibTodayYmd()): TransactionFilters {
  const monthRange = getPeriodRange("month", todayYmd);
  return {
    periodMode: "month",
    anchorDate: todayYmd,
    startDate: monthRange.startDate,
    endDate: monthRange.endDate,
    unitId: "all",
    type: "all",
    categoryId: "all",
    method: "all",
  };
}

export default function TransactionsPage() {
  const { user } = useAuthStore();
  
  // Data State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    currentBalance: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters State (draft inputs vs applied filters; defaults to Bulan Ini)
  const [draftFilters, setDraftFilters] = useState<TransactionFilters>(() =>
    createDefaultFilters()
  );
  const [appliedFilters, setAppliedFilters] = useState<TransactionFilters>(() =>
    createDefaultFilters()
  );
  const [refreshTick, setRefreshTick] = useState(0);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Form Fields
  const [formType, setFormType] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [formCategoryId, setFormCategoryId] = useState<string>("");
  const [formMethod, setFormMethod] = useState<PaymentMethod>("CASH");
  const [formAmount, setFormAmount] = useState<string>("");
  const [formDescription, setFormDescription] = useState("");
  const [formUnitId, setFormUnitId] = useState<number>(3); // default SD

  const isUnitAdmin = user?.role === "UNIT_ADMIN";
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  // Fetch Categories
  const fetchCategories = useCallback(async () => {
    try {
      const response = await api.get("/categories");
      setCategories(response.data.data);
    } catch (err) {
      console.error("Gagal mengambil data kategori", err);
    }
  }, []);

  // Fetch Transactions and Summary using explicit appliedFilters
  const fetchTransactions = useCallback(
    async (filtersToUse: TransactionFilters) => {
      setLoading(true);
      setError(null);
      try {
        const params: Record<string, string | number> = {};

        // Enforce schoolUnitId
        if (isUnitAdmin && user?.schoolUnitId) {
          params.schoolUnitId = user.schoolUnitId;
        } else if (!isUnitAdmin && filtersToUse.unitId !== "all") {
          params.schoolUnitId = Number(filtersToUse.unitId);
        }

        if (filtersToUse.type !== "all") {
          params.type = filtersToUse.type;
        }

        if (filtersToUse.categoryId !== "all") {
          params.categoryId = Number(filtersToUse.categoryId);
        }

        if (filtersToUse.startDate) {
          params.startDate = filtersToUse.startDate;
        }

        if (filtersToUse.endDate) {
          params.endDate = filtersToUse.endDate;
        }

        const response = await api.get("/transactions", { params });
        setTransactions(response.data.data);
        setSummary(response.data.summary);
      } catch (err: any) {
        setError(err.response?.data?.message || "Gagal mengambil rekapitulasi buku kas");
      } finally {
        setLoading(false);
      }
    },
    [isUnitAdmin, user?.schoolUnitId]
  );

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchTransactions(appliedFilters);
  }, [appliedFilters, refreshTick, fetchTransactions]);

  // Select a period preset in draft filter state (does not auto-fetch until Terapkan Filter)
  const handleSelectPeriodPreset = (mode: DatePeriodMode) => {
    setError(null);
    if (mode === "custom") {
      setDraftFilters((prev) => ({ ...prev, periodMode: "custom" }));
      return;
    }

    const todayYmd = getWibTodayYmd();
    const range = getPeriodRange(mode, todayYmd);
    setDraftFilters((prev) => ({
      ...prev,
      periodMode: mode,
      anchorDate: todayYmd,
      startDate: range.startDate,
      endDate: range.endDate,
    }));
  };

  // Apply draft filters explicitly on button click / form submit
  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      draftFilters.startDate &&
      draftFilters.endDate &&
      draftFilters.startDate > draftFilters.endDate
    ) {
      setError("Tanggal mulai tidak boleh lebih besar dari tanggal selesai.");
      return;
    }
    setError(null);
    setAppliedFilters({ ...draftFilters });
  };

  // Reset all filters back to default (Bulan Ini)
  const handleResetFilters = () => {
    setError(null);
    const defaults = createDefaultFilters();
    setDraftFilters(defaults);
    setAppliedFilters(defaults);
  };

  // Date-based pagination: step backward (-1) or forward (+1) immediately on appliedFilters
  const handlePaginatePeriod = (direction: -1 | 1) => {
    const shifted = shiftPeriodRange(
      appliedFilters.periodMode,
      { startDate: appliedFilters.startDate, endDate: appliedFilters.endDate },
      appliedFilters.anchorDate,
      direction
    );
    if (!shifted) return;

    setError(null);
    const nextApplied: TransactionFilters = {
      ...appliedFilters,
      anchorDate: shifted.anchorDate,
      startDate: shifted.startDate,
      endDate: shifted.endDate,
    };
    setAppliedFilters(nextApplied);
    setDraftFilters((prev) => ({
      ...prev,
      periodMode: nextApplied.periodMode,
      anchorDate: shifted.anchorDate,
      startDate: shifted.startDate,
      endDate: shifted.endDate,
    }));
  };

  // Quick jump back to today's day / week / month
  const handleJumpToCurrentPeriod = () => {
    const todayYmd = getWibTodayYmd();
    const targetMode: Exclude<DatePeriodMode, "custom"> =
      appliedFilters.periodMode === "custom" ? "month" : appliedFilters.periodMode;
    const range = getPeriodRange(targetMode, todayYmd);

    setError(null);
    const nextApplied: TransactionFilters = {
      ...appliedFilters,
      periodMode: targetMode,
      anchorDate: todayYmd,
      startDate: range.startDate,
      endDate: range.endDate,
    };
    setAppliedFilters(nextApplied);
    setDraftFilters((prev) => ({
      ...prev,
      periodMode: targetMode,
      anchorDate: todayYmd,
      startDate: range.startDate,
      endDate: range.endDate,
    }));
  };

  // Handle open create modal
  const openCreateModal = () => {
    setModalMode("create");
    setSelectedTransaction(null);
    setFormType("INCOME");
    setFormCategoryId("");
    setFormMethod("CASH");
    setFormAmount("");
    setFormDescription("");
    setFormUnitId(isUnitAdmin ? (user.schoolUnitId || 3) : 3);
    setIsModalOpen(true);
  };

  // Handle open edit modal
  const openEditModal = (tr: Transaction) => {
    if (tr.invoiceId !== null) {
      setError("Transaksi yang tertaut ke tagihan siswa tidak dapat diubah langsung di Buku Kas. Gunakan menu Daftar Invoice.");
      return;
    }
    setModalMode("edit");
    setSelectedTransaction(tr);
    setFormType(tr.type);
    setFormCategoryId(String(tr.categoryId));
    setFormMethod(tr.paymentMethod);
    setFormAmount(String(tr.amount));
    setFormDescription(tr.description || "");
    setFormUnitId(tr.schoolUnitId);
    setIsModalOpen(true);
  };

  // Filter categories based on selected transaction type in form
  const filteredCategories = categories.filter(
    (cat) => cat.type === formType
  );

  // Automatically sync category whenever formType changes and current selection no longer matches
  useEffect(() => {
    const isCurrentValid = filteredCategories.some(
      (cat) => String(cat.id) === formCategoryId
    );
    if (!isCurrentValid) {
      setFormCategoryId(filteredCategories.length > 0 ? String(filteredCategories[0]?.id) : "");
    }
  }, [formType, categories, modalMode, formCategoryId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setSuccessMsg(null);

    const amountNum = Number(formAmount);
    if (!formAmount || isNaN(amountNum) || amountNum <= 0) {
      setError("Nominal transaksi harus berupa angka positif");
      return;
    }

    if (!formCategoryId) {
      setError("Silakan pilih kategori transaksi");
      return;
    }

    const payload = {
      type: formType,
      categoryId: Number(formCategoryId),
      paymentMethod: formMethod,
      amount: amountNum,
      description: formDescription.trim() || undefined,
      schoolUnitId: formUnitId,
    };

    setIsSubmitting(true);
    try {
      if (modalMode === "create") {
        const response = await api.post("/transactions", payload);
        setSuccessMsg(response.data.message || "Transaksi berhasil dicatat");
      } else if (modalMode === "edit" && selectedTransaction) {
        const response = await api.put(`/transactions/${selectedTransaction.id}`, payload);
        setSuccessMsg(response.data.message || "Transaksi berhasil diperbarui");
      }
      setIsModalOpen(false);
      setRefreshTick((prev) => prev + 1);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menyimpan pencatatan transaksi");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (deletingId !== null) return;
    if (!confirm("Apakah Anda yakin ingin menghapus transaksi buku kas ini? Tindakan ini tidak dapat dibatalkan.")) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setDeletingId(id);
    try {
      const response = await api.delete(`/transactions/${id}`);
      setSuccessMsg(response.data.message || "Transaksi berhasil dihapus");
      setRefreshTick((prev) => prev + 1);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menghapus transaksi");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredTransactions = transactions.filter((tr) => {
    if (appliedFilters.method === "all") return true;
    if (appliedFilters.method === "online") {
      return tr.paymentMethod === "MIDTRANS" || tr.paymentMethod === "DOKU";
    }
    if (appliedFilters.method === "cash") {
      return tr.paymentMethod === "CASH" || tr.paymentMethod === "TRANSFER";
    }
    return true;
  });

  const filteredIncome = filteredTransactions
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => sum + t.amount, 0);

  const filteredExpense = filteredTransactions
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => sum + t.amount, 0);

  const filteredBalance = filteredIncome - filteredExpense;

  const totalIncome = appliedFilters.method === "all" ? summary.totalIncome : filteredIncome;
  const totalExpense = appliedFilters.method === "all" ? summary.totalExpense : filteredExpense;
  const currentBalance = appliedFilters.method === "all" ? summary.currentBalance : filteredBalance;

  const todayWib = getWibTodayYmd();
  const defaultMonthRange = getPeriodRange("month", todayWib);
  const isDefaultFilter = (f: TransactionFilters) =>
    f.periodMode === "month" &&
    f.startDate === defaultMonthRange.startDate &&
    f.endDate === defaultMonthRange.endDate &&
    f.unitId === "all" &&
    f.type === "all" &&
    f.categoryId === "all" &&
    f.method === "all";

  const hasPendingFilterChanges =
    draftFilters.periodMode !== appliedFilters.periodMode ||
    draftFilters.startDate !== appliedFilters.startDate ||
    draftFilters.endDate !== appliedFilters.endDate ||
    draftFilters.unitId !== appliedFilters.unitId ||
    draftFilters.type !== appliedFilters.type ||
    draftFilters.categoryId !== appliedFilters.categoryId ||
    draftFilters.method !== appliedFilters.method;

  const hasNonDefaultFilters =
    !isDefaultFilter(draftFilters) || !isDefaultFilter(appliedFilters);

  const activePeriodHeading = formatPeriodHeading(appliedFilters.periodMode, {
    startDate: appliedFilters.startDate,
    endDate: appliedFilters.endDate,
  });
  const paginationLabels = getPaginationLabels(appliedFilters.periodMode);
  const canPaginatePeriod =
    shiftPeriodRange(
      appliedFilters.periodMode,
      { startDate: appliedFilters.startDate, endDate: appliedFilters.endDate },
      appliedFilters.anchorDate,
      -1
    ) !== null;
  const isOnCurrentPeriod = isCurrentPeriod(
    appliedFilters.periodMode,
    { startDate: appliedFilters.startDate, endDate: appliedFilters.endDate },
    todayWib
  );

  const getUnitName = (unitId: number) => {
    return SCHOOL_UNITS.find((u) => u.id === unitId)?.name || `Unit ${unitId}`;
  };

  const formatDate = (isoString: string) => {
    return new Date(isoString).toLocaleDateString("id-ID", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleExportCsv = () => {
    const headers = ["Tanggal", "Jenis", "Kategori", "Metode", "Nominal", "Deskripsi", "Unit Sekolah"];
    const rows = filteredTransactions.map((t) => [
      new Date(t.date).toLocaleDateString("id-ID"),
      t.type === "INCOME" ? "Pemasukan" : "Pengeluaran",
      t.category?.name || "",
      t.paymentMethod === "MIDTRANS"
        ? "Online"
        : t.paymentMethod === "DOKU"
        ? "Online (DOKU)"
        : t.paymentMethod,
      t.amount,
      t.description || "",
      getUnitName(t.schoolUnitId),
    ]);

    const rangeSuffix =
      appliedFilters.startDate && appliedFilters.endDate
        ? appliedFilters.startDate === appliedFilters.endDate
          ? appliedFilters.startDate
          : `${appliedFilters.startDate}_sd_${appliedFilters.endDate}`
        : getWibTodayYmd();

    exportToCsv(`Laporan_Kasir_${rangeSuffix}.csv`, headers, rows);
  };

  return (
    <div className="space-y-6 relative">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-400" />
            Jurnal Buku Kas
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Rekapitulasi total saldo kas masuk, kas keluar, dan detail jurnal transaksi operasional.
          </p>
        </div>

        <div className="flex gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportCsv}
            disabled={filteredTransactions.length === 0}
            className="inline-flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            Export CSV
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat Transaksi Baru
          </button>
        </div>
      </div>

      {/* Alerts */}
      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-500/30 p-3 rounded-lg text-xs text-emerald-400"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 bg-red-950/40 border border-red-500/30 p-3 rounded-lg text-xs text-red-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Informational Callout for Student SPP / Tuition Fees */}
      <div className="bg-indigo-950/30 border border-indigo-500/30 p-4 rounded-xl text-xs text-indigo-200 flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-white text-xs">
            Ingin mencatat pelunasan SPP bulanan atau biaya siswa (Tunai / Transfer Bank)?
          </p>
          <p className="text-slate-300 text-[11px] leading-relaxed">
            Untuk pembayaran biaya siswa, silakan gunakan menu{" "}
            <Link to="/payments" className="text-indigo-400 font-bold underline hover:text-indigo-300">
              Kasir Pembayaran Sekolah (Manual / Loket)
            </Link>
            . Pembayaran yang diinput melalui menu tersebut otomatis melunasi tagihan siswa dan menyinkronkan status di dashboard wali murid.
          </p>
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Income */}
        <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl flex items-center justify-between backdrop-blur-md">
          <div className="space-y-1">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Total Pemasukan
            </p>
            <p className="text-xl font-extrabold text-emerald-400">
              {formatRupiah(totalIncome)}
            </p>
            <p className="text-[10px] text-slate-500">
              {activePeriodHeading.badge} · {activePeriodHeading.title}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <ArrowUpCircle className="w-6 h-6" />
          </div>
        </div>

        {/* Total Expense */}
        <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl flex items-center justify-between backdrop-blur-md">
          <div className="space-y-1">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Total Pengeluaran
            </p>
            <p className="text-xl font-extrabold text-rose-400">
              {formatRupiah(totalExpense)}
            </p>
            <p className="text-[10px] text-slate-500">
              {activePeriodHeading.badge} · {activePeriodHeading.title}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
            <ArrowDownCircle className="w-6 h-6" />
          </div>
        </div>

        {/* Period Balance */}
        <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl flex items-center justify-between backdrop-blur-md">
          <div className="space-y-1">
            <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Saldo Periode
            </p>
            <p className="text-xl font-extrabold text-indigo-400">
              {formatRupiah(currentBalance)}
            </p>
            <p className="text-[10px] text-slate-500">
              {activePeriodHeading.badge} · {activePeriodHeading.title}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
            <Wallet className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filters Form (explicit Apply Filter workflow) */}
      <form
        onSubmit={handleApplyFilters}
        className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-xl space-y-4 backdrop-blur-md text-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Filter className="w-4 h-4 text-indigo-400" />
            <span className="font-semibold text-white">Filter Jurnal Buku Kas</span>
          </div>

          {/* Quick Period Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">Periode:</span>
            {PERIOD_PRESETS.map((preset) => {
              const isSelected = draftFilters.periodMode === preset.mode;
              return (
                <button
                  key={preset.mode}
                  type="button"
                  onClick={() => handleSelectPeriodPreset(preset.mode)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-indigo-100 border-indigo-300 text-indigo-700 shadow-xs dark:bg-indigo-600/20 dark:border-indigo-500/60 dark:text-indigo-300 dark:shadow-sm"
                      : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-700 dark:hover:text-slate-200"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {/* Unit selection (Only for SUPER_ADMIN) */}
          {!isUnitAdmin && (
            <div className="space-y-1">
              <label htmlFor="tx-filter-unit" className="font-medium text-slate-400 block">
                Unit Sekolah
              </label>
              <select
                id="tx-filter-unit"
                value={draftFilters.unitId}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, unitId: e.target.value }))
                }
                className="w-full bg-slate-950 border border-slate-800 text-slate-300 px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all">Semua Unit</option>
                {SCHOOL_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Type selection */}
          <div className="space-y-1">
            <label htmlFor="tx-filter-type" className="font-medium text-slate-400 block">
              Tipe Jurnal
            </label>
            <select
              id="tx-filter-type"
              value={draftFilters.type}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  type: e.target.value,
                  categoryId: "all", // Reset category if type changes to avoid mismatch
                }))
              }
              className="w-full bg-slate-950 border border-slate-800 text-slate-300 px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">Semua Transaksi</option>
              <option value="INCOME">Hanya Pemasukan</option>
              <option value="EXPENSE">Hanya Pengeluaran</option>
            </select>
          </div>

          {/* Category / Sumber Dana selection */}
          <div className="space-y-1">
            <label htmlFor="tx-filter-category" className="font-medium text-slate-400 block">
              Kategori / Sumber Dana
            </label>
            <select
              id="tx-filter-category"
              value={draftFilters.categoryId}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className="w-full bg-slate-950 border border-slate-800 text-slate-300 px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">Semua Kategori</option>
              {categories
                .filter((cat) =>
                  draftFilters.type === "all" ? true : cat.type === draftFilters.type
                )
                .map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.type === "INCOME" ? "Masuk" : "Keluar"})
                  </option>
                ))}
            </select>
          </div>

          {/* Payment Method selection */}
          <div className="space-y-1">
            <label htmlFor="tx-filter-method" className="font-medium text-slate-400 block">
              Metode Pembayaran
            </label>
            <select
              id="tx-filter-method"
              value={draftFilters.method}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, method: e.target.value }))
              }
              className="w-full bg-slate-950 border border-slate-800 text-slate-300 px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">Semua Metode</option>
              <option value="online">Online (QRIS / Gateway)</option>
              <option value="cash">Cash (Tunai / Transfer)</option>
            </select>
          </div>

          {/* Start Date */}
          <div className="space-y-1">
            <label htmlFor="tx-filter-start-date" className="font-medium text-slate-400 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" /> Tanggal Mulai
            </label>
            <input
              id="tx-filter-start-date"
              type="date"
              value={draftFilters.startDate}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  periodMode: "custom",
                  anchorDate: e.target.value || prev.anchorDate,
                  startDate: e.target.value,
                }))
              }
              className="w-full bg-slate-950 border border-slate-800 text-slate-300 px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* End Date */}
          <div className="space-y-1">
            <label htmlFor="tx-filter-end-date" className="font-medium text-slate-400 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" /> Tanggal Selesai
            </label>
            <input
              id="tx-filter-end-date"
              type="date"
              value={draftFilters.endDate}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  periodMode: "custom",
                  endDate: e.target.value,
                }))
              }
              className="w-full bg-slate-950 border border-slate-800 text-slate-300 px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Apply & Reset actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/60">
          <span className="text-[11px] text-slate-500">
            {hasPendingFilterChanges ? (
              <span className="text-amber-400 font-medium">
                Perubahan filter belum diterapkan — klik Terapkan Filter untuk memuat jurnal kas.
              </span>
            ) : (
              "Pilih periode atau filter lain lalu klik Terapkan Filter untuk memuat data."
            )}
          </span>
          <div className="flex items-center gap-2">
            {hasNonDefaultFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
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

      {/* Transactions History Table with Date-Based Pagination */}
      <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden backdrop-blur-md">
        {/* Top Date Pagination Bar */}
        <div className="px-5 py-3.5 border-b border-slate-800/80 bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              {activePeriodHeading.badge}
            </span>
            <div>
              <p className="text-xs font-bold text-white leading-tight">
                {activePeriodHeading.title}
              </p>
              <p className="text-[11px] text-slate-400">
                {activePeriodHeading.subtitle} ·{" "}
                <span className="text-slate-300 font-semibold">
                  {filteredTransactions.length} transaksi
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handlePaginatePeriod(-1)}
              disabled={loading || !canPaginatePeriod}
              title={
                canPaginatePeriod
                  ? paginationLabels.prev
                  : "Isi tanggal mulai dan selesai untuk navigasi periode"
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 hover:border-slate-700 text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {paginationLabels.prev}
            </button>

            {!isOnCurrentPeriod && (
              <button
                type="button"
                onClick={handleJumpToCurrentPeriod}
                disabled={loading}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3 h-3" />
                {paginationLabels.jumpToday}
              </button>
            )}

            <button
              type="button"
              onClick={() => handlePaginatePeriod(1)}
              disabled={loading || !canPaginatePeriod}
              title={
                canPaginatePeriod
                  ? paginationLabels.next
                  : "Isi tanggal mulai dan selesai untuk navigasi periode"
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 hover:border-slate-700 text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {paginationLabels.next}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="transactions-table-caption"
          className="overflow-x-auto"
        >
          {loading ? (
            <div role="status" className="p-12 text-center text-xs text-slate-500 animate-pulse">
              Memuat data jurnal kas ({activePeriodHeading.title})...
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 space-y-1">
              <p>
                {transactions.length === 0
                  ? `Tidak ada transaksi kas pada periode ${activePeriodHeading.title}.`
                  : "Tidak ada data transaksi yang cocok dengan filter metode pembayaran Anda."}
              </p>
              <p className="text-[11px] text-slate-600">
                Gunakan tombol {paginationLabels.prev} / {paginationLabels.next} atau ubah filter tanggal untuk melihat periode lain.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <caption id="transactions-table-caption" className="visually-hidden">
                Jurnal buku kas periode {activePeriodHeading.title}
              </caption>
              <thead>
                <tr className="border-b border-slate-800/80 bg-slate-950/30 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  <th scope="col" className="px-6 py-4">Tanggal</th>
                  <th scope="col" className="px-6 py-4">Jenis</th>
                  <th scope="col" className="px-6 py-4">Kategori</th>
                  <th scope="col" className="px-6 py-4">Metode</th>
                  <th scope="col" className="px-6 py-4">Nominal</th>
                  <th scope="col" className="px-6 py-4">Keterangan</th>
                  <th scope="col" className="px-6 py-4">Unit Sekolah</th>
                  <th scope="col" className="px-6 py-4">Dicatat Oleh</th>
                  {isSuperAdmin && <th scope="col" className="px-6 py-4 text-center">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50 text-xs text-slate-300">
                {filteredTransactions.map((tr) => (
                  <tr
                    key={tr.id}
                    className="hover:bg-slate-800/10 transition-colors"
                  >
                    <td className="px-6 py-4 text-slate-400 whitespace-nowrap">
                      {formatDate(tr.date)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        tr.type === "INCOME"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                      }`}>
                        {tr.type === "INCOME" ? "MASUK" : "KELUAR"}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-white">
                      {tr.category?.name}
                    </td>
                    <td className="px-6 py-4 font-medium">
                      <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                        tr.paymentMethod === "MIDTRANS" || tr.paymentMethod === "DOKU"
                          ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20 animate-fadeIn"
                          : tr.paymentMethod === "TRANSFER"
                          ? "bg-sky-500/10 text-sky-400 border-sky-500/20"
                          : "bg-slate-800/40 text-slate-400 border-slate-700/60"
                      }`}>
                        {tr.paymentMethod === "MIDTRANS"
                          ? "ONLINE"
                          : tr.paymentMethod === "DOKU"
                          ? "ONLINE (DOKU)"
                          : tr.paymentMethod}
                      </span>
                    </td>

                    <td className={`px-6 py-4 font-bold ${
                      tr.type === "INCOME" ? "text-emerald-400" : "text-rose-400"
                    }`}>
                      {tr.type === "INCOME" ? "+" : "-"} {formatRupiah(tr.amount)}
                    </td>
                    <td className="px-6 py-4 max-w-xs truncate text-slate-400" title={tr.description || ""}>
                      {tr.description || "-"}
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        {getUnitName(tr.schoolUnitId)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {tr.recordedBy?.name || "Sistem"}
                    </td>
                    {isSuperAdmin && (
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        {tr.invoiceId !== null ? (
                          <span
                            className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800/60 text-slate-400 border border-slate-700/60"
                            title="Transaksi tertaut tagihan siswa hanya dapat diubah atau dibatalkan melalui menu Daftar Invoice"
                          >
                            Tertaut Tagihan
                          </span>
                        ) : (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(tr)}
                              disabled={deletingId === tr.id}
                              className="p-1.5 bg-slate-850 hover:bg-slate-750 text-indigo-400 hover:text-indigo-300 rounded border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer disabled:opacity-40"
                              aria-label={`Edit transaksi ${tr.category?.name || tr.id}`}
                              title="Edit Transaksi"
                            >
                              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(tr.id)}
                              disabled={deletingId !== null}
                              className="p-1.5 bg-slate-850 hover:bg-slate-750 text-rose-400 hover:text-rose-300 rounded border border-slate-800 hover:border-slate-700 transition-colors cursor-pointer disabled:opacity-40"
                              aria-label={`Hapus transaksi ${tr.category?.name || tr.id}`}
                              title="Hapus Transaksi"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Bottom Date Pagination Bar */}
        {!loading && (
          <div className="px-5 py-3 border-t border-slate-800/80 bg-slate-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px]">
            <span className="text-slate-400">
              Periode aktif:{" "}
              <span className="text-slate-200 font-semibold">{activePeriodHeading.title}</span>{" "}
              ({activePeriodHeading.subtitle}) ·{" "}
              <span className="text-slate-200 font-semibold">{filteredTransactions.length}</span>{" "}
              transaksi
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handlePaginatePeriod(-1)}
                disabled={loading || !canPaginatePeriod}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Sebelumnya
              </button>

              {!isOnCurrentPeriod && (
                <button
                  type="button"
                  onClick={handleJumpToCurrentPeriod}
                  disabled={loading}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 font-semibold transition-colors cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-3 h-3" />
                  {paginationLabels.jumpToday}
                </button>
              )}

              <button
                type="button"
                onClick={() => handlePaginatePeriod(1)}
                disabled={loading || !canPaginatePeriod}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Berikutnya
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal CRUD Dialog */}
      <ModalDialog
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        dismissible={!isSubmitting}
        ariaLabelledBy="transaction-modal-title"
        dialogClassName="w-full max-w-md"
        panelClassName="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative max-h-[90dvh] overflow-y-auto text-slate-100 animate-scale-up"
      >
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setIsModalOpen(false)}
          aria-label="Tutup dialog pencatatan transaksi"
          className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <h2 id="transaction-modal-title" className="text-base font-bold text-white mb-6 pr-6">
          {modalMode === "create" ? "Pencatatan Transaksi Buku Kas" : "Perbarui Transaksi Buku Kas"}
        </h2>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          
          {/* Type Selection */}
          <fieldset className="space-y-1.5">
            <legend className="font-semibold text-slate-300">Jenis Transaksi</legend>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                aria-pressed={formType === "INCOME"}
                onClick={() => setFormType("INCOME")}
                className={`py-2 rounded-lg font-bold transition-all border text-center cursor-pointer ${
                  formType === "INCOME"
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400 shadow-md"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                KAS MASUK (INCOME)
              </button>
              <button
                type="button"
                aria-pressed={formType === "EXPENSE"}
                onClick={() => setFormType("EXPENSE")}
                className={`py-2 rounded-lg font-bold transition-all border text-center cursor-pointer ${
                  formType === "EXPENSE"
                    ? "bg-rose-500/15 border-rose-500/40 text-rose-400 shadow-md"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                KAS KELUAR (EXPENSE)
              </button>
            </div>
          </fieldset>

          {/* Category Dropdown (Filtered dynamically based on Type) */}
          <div className="space-y-1.5">
            <label htmlFor="tx-form-category" className="font-semibold text-slate-300 block">
              Kategori Pos Kas
            </label>
            <select
              id="tx-form-category"
              name="categoryId"
              value={formCategoryId}
              onChange={(e) => setFormCategoryId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
            >
              {filteredCategories.length === 0 ? (
                <option value="">-- Tidak ada kategori yang cocok --</option>
              ) : (
                filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} {cat.schoolUnitId ? `(${getUnitName(cat.schoolUnitId)})` : "(Global)"}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Payment Method */}
          <div className="space-y-1.5">
            <label htmlFor="tx-form-method" className="font-semibold text-slate-300 block">
              Metode Pembayaran
            </label>
            <select
              id="tx-form-method"
              name="paymentMethod"
              value={formMethod}
              onChange={(e) => setFormMethod(e.target.value as PaymentMethod)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
            >
              <option value="CASH">Tunai (CASH)</option>
              <option value="TRANSFER">Transfer Bank (TRANSFER)</option>
              {modalMode === "edit" && formMethod === "MIDTRANS" && (
                <option value="MIDTRANS">Online Gateway (MIDTRANS)</option>
              )}
              {modalMode === "edit" && formMethod === "DOKU" && (
                <option value="DOKU">Online Gateway (DOKU)</option>
              )}
            </select>
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <label htmlFor="tx-form-amount" className="font-semibold text-slate-300 block">
              Nominal Transaksi (IDR)
            </label>
            <input
              id="tx-form-amount"
              name="amount"
              type="number"
              inputMode="numeric"
              min="1"
              required
              placeholder="Contoh: 50000"
              value={formAmount}
              onChange={(e) => setFormAmount(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-750 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          {/* School Unit selection (Only configured by SUPER_ADMIN, locked for UNIT_ADMIN) */}
          <div className="space-y-1.5">
            <label htmlFor="tx-form-unit" className="font-semibold text-slate-300 block">
              Unit Keuangan Sekolah
            </label>
            {isUnitAdmin ? (
              <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-lg text-slate-400">
                {getUnitName(formUnitId)}
              </div>
            ) : (
              <select
                id="tx-form-unit"
                name="schoolUnitId"
                value={formUnitId}
                onChange={(e) => setFormUnitId(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 transition-colors"
              >
                {SCHOOL_UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label htmlFor="tx-form-description" className="font-semibold text-slate-300 block">
              Deskripsi / Keterangan (Opsional)
            </label>
            <textarea
              id="tx-form-description"
              name="description"
              placeholder="Masukkan keterangan detail transaksi..."
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={3}
              className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg placeholder:text-slate-750 focus:outline-none focus:border-indigo-500 transition-colors resize-y"
            />
          </div>

          {/* Submit Buttons */}
          <div className="flex gap-3 justify-end pt-4 border-t border-slate-800/60 mt-6">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium shadow-md shadow-indigo-500/10 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting
                ? "Menyimpan..."
                : modalMode === "create"
                ? "Catat Transaksi"
                : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
