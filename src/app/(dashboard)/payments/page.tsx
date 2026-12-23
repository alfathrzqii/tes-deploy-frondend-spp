import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { api } from "@/lib/api";
import { IS_PAYMENT_GATEWAY_MAINTENANCE } from "@/lib/paymentConfig";
import {
  CreditCard,
  Search,
  AlertCircle,
  CheckCircle2,
  Calendar,
  User,
  GraduationCap,
  Receipt,
  ArrowRight,
  Calculator,
  Printer,
  MessageCircle,
  X,
  RefreshCw,
} from "lucide-react";
import { escapeHtml, printA4FourSlotReceipt } from "@/lib/receiptPrinter";
import { MONTHS, formatRupiah, formatTerbilang } from "@/lib/formatters";
import PaymentMethodModal from "@/components/PaymentMethodModal";

interface Student {
  id: number;
  studentNumber: string;
  name: string;
  className: string;
  schoolUnitId: number;
  parentId: number;
  enrollmentYear: number;
  discountAmount: number;
  discountEquipment?: number;
  discountExtracurricular?: number;
  registrationStatus?: string;
  parent: {
    name: string;
    phoneNumber: string;
    email: string | null;
  };
  sdExtracurriculars?: { id: number; name: string; fee: number }[];
}

interface SppTariff {
  id: number;
  schoolUnitId: number;
  enrollmentYear: number;
  amount: number;
}

interface InvoiceTransaction {
  id: number;
  amount: number;
  date: string;
  paymentMethod: string;
  description?: string;
}

interface DBInvoice {
  id: number;
  studentId: number;
  invoiceType: "SPP" | "EKSTRAKURIKULER" | "UANG_PERALATAN" | "DAFTAR_ULANG" | "SERAGAM" | "UANG_PENGEMBANGAN" | "KEGIATAN" | "LAINNYA" | "FULLDAY";
  month: number;
  year: number;
  baseAmount: number;
  discountApplied: number;
  amount: number;
  status: "PENDING" | "PARTIALLY_PAID" | "PAID" | "VOID";
  transactions: InvoiceTransaction[];
  midtransOrderId?: string | null;
}

const SCHOOL_UNITS = [
  { id: 1, name: "KB" },
  { id: 2, name: "RA" },
  { id: 3, name: "SD" },
  { id: 4, name: "TPA" },
];

function resolvePaymentMethod(inv: DBInvoice, tx?: InvoiceTransaction | null): "MIDTRANS" | "TRANSFER" | "CASH" {
  if (tx?.paymentMethod) {
    const pm = String(tx.paymentMethod).toUpperCase();
    if (pm === "MIDTRANS" || pm === "ONLINE" || pm === "PAKASIR" || pm === "QRIS") return "MIDTRANS";
    if (pm === "TRANSFER") return "TRANSFER";
    if (pm === "CASH") return "CASH";
  }
  if (tx?.description && (tx.description.toLowerCase().includes("online") || tx.description.toLowerCase().includes("pakasir"))) {
    return "MIDTRANS";
  }
  if (inv.midtransOrderId) {
    return "MIDTRANS";
  }
  return "CASH";
}

function getPaymentMethodDetails(method: string, midtransOrderId?: string | null) {
  const m = String(method || "").toUpperCase();
  if (m === "MIDTRANS" || m === "ONLINE" || m === "PAKASIR" || m === "QRIS" || Boolean(midtransOrderId)) {
    return {
      type: "MIDTRANS",
      badgeText: "Portal Online (QRIS / Pakasir)",
      amountTitle: "Jumlah Nominal Pembayaran Online Diterima",
      methodLabel: "Portal Online (QRIS / Pakasir Gateway)",
      noteText: "• Simpan kuitansi ini sebagai bukti pembayaran transaksi online (QRIS/Pakasir) yang sah.",
      badgeColor: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
    };
  }
  if (m === "TRANSFER") {
    return {
      type: "TRANSFER",
      badgeText: "Transfer Bank (BSI)",
      amountTitle: "Jumlah Nominal Transfer Diterima",
      methodLabel: "Transfer Bank (TF Manual / Rekening BSI)",
      noteText: "• Simpan kuitansi ini sebagai bukti pembayaran transfer bank yang sah.",
      badgeColor: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    };
  }
  return {
    type: "CASH",
    badgeText: "Tunai / Kasir Loket",
    amountTitle: "Jumlah Nominal Tunai Diterima",
    methodLabel: "Tunai / Kasir Loket Offline",
    noteText: "• Simpan kuitansi ini sebagai bukti pembayaran tunai yang sah.",
    badgeColor: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  };
}

export default function PaymentsPage() {
  const { user } = useAuthStore();
  
  // Search state
  const [nisQuery, setNisQuery] = useState("");
  const [foundStudent, setFoundStudent] = useState<Student | null>(null);
  const [tariffs, setTariffs] = useState<SppTariff[]>([]);
  const [matchingTariff, setMatchingTariff] = useState<SppTariff | null>(null);
  
  // Student invoices states
  const [studentInvoices, setStudentInvoices] = useState<DBInvoice[]>([]);
  
  // Payment states
  const [invoiceType, setInvoiceType] = useState<"SPP" | "FULLDAY" | "UANG_PENGEMBANGAN" | "UANG_PERALATAN" | "EKSTRAKURIKULER" | "DAFTAR_ULANG" | "SERAGAM">("SPP");
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [paymentAmount, setPaymentAmount] = useState<string>("");
  const [offlinePaymentMethod, setOfflinePaymentMethod] = useState<"CASH" | "TRANSFER">("CASH");
  const [syncLoading, setSyncLoading] = useState(false);

  // Transaction results states
  const [searchLoading, setSearchLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<any | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  // Print Selection Modal states
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedForPrintKeys, setSelectedForPrintKeys] = useState<string[]>([]);

  // Payment Method Confirmation Modal states (replaces window.confirm)
  const [payModalInvoice, setPayModalInvoice] = useState<DBInvoice | null>(null);
  const [payModalSubmitting, setPayModalSubmitting] = useState(false);

  const handleSyncPakasir = async () => {
    setSyncLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload: any = {};
      if (foundStudent) {
        payload.studentNumber = foundStudent.studentNumber;
      }
      const res = await api.post("/invoices/pakasir/sync", payload);
      setSuccessMsg(res.data.message || "Sinkronisasi status transaksi Pakasir berhasil");
      if (foundStudent) {
        const invResponse = await api.get(`/invoices/student/${foundStudent.studentNumber}`);
        setStudentInvoices(invResponse.data.data || []);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menyinkronkan status transaksi Pakasir");
    } finally {
      setSyncLoading(false);
    }
  };

  // Fetch tariffs on mount to help calculate discounted estimates
  const fetchTariffs = async () => {
    try {
      const response = await api.get("/spp-tariffs");
      setTariffs(response.data.data);
    } catch (err) {
      console.error("Gagal memuat tarif SPP", err);
    }
  };

  useEffect(() => {
    fetchTariffs();
  }, []);

  const getInvoiceTypeName = (type: string) => {
    if (type === "SPP") return "SPP Bulanan";
    if (type === "UANG_PENGEMBANGAN") return "Uang Pengembangan";
    if (type === "UANG_PERALATAN") return "Uang Peralatan";
    if (type === "EKSTRAKURIKULER") return "Uang Ekstrakurikuler (Ekskul)";
    if (type === "DAFTAR_ULANG") return "Uang Daftar Ulang";
    if (type === "SERAGAM") return "Uang Seragam";
    if (type === "FULLDAY") return "Biaya Fullday Bulanan";
    return type;
  };

  const getNonSppDetails = (type: typeof invoiceType) => {
    let inv;
    if (type === "FULLDAY") {
      inv = studentInvoices.find(
        (i) => i.invoiceType === type && i.year === selectedYear && i.month === selectedMonth
      );
    } else {
      inv = studentInvoices.find((i) => i.invoiceType === type && i.year === selectedYear);
    }
    if (!inv) return { status: "PENDING", total: 0, baseAmount: 0, discountApplied: 0, alreadyPaid: 0, remaining: 0 };
    const paid = (inv.transactions || []).reduce((sum, tx) => sum + tx.amount, 0);
    const targetAmount = inv.amount > 0 ? inv.amount : (inv.baseAmount || 0);
    let remaining = 0;
    if (inv.status === "PAID") {
      remaining = 0;
    } else if (inv.status === "PENDING" && paid >= targetAmount) {
      remaining = targetAmount;
    } else {
      remaining = Math.max(0, targetAmount - paid);
    }
    return {
      status: inv.status,
      total: inv.amount,
      baseAmount: inv.baseAmount || inv.amount,
      discountApplied: inv.discountApplied || 0,
      alreadyPaid: paid,
      remaining,
      invoice: inv
    };
  };

  // Update matching tariff when student & unit/year changes
  useEffect(() => {
    if (foundStudent && tariffs.length > 0) {
      const match = tariffs.find(
        (t) =>
          t.schoolUnitId === foundStudent.schoolUnitId &&
          t.enrollmentYear === foundStudent.enrollmentYear
      );
      setMatchingTariff(match || null);
    }
  }, [foundStudent, tariffs]);

  // Auto-set payment amount based on tariff discount and selected invoice type
  useEffect(() => {
    if (foundStudent) {
      if (invoiceType === "SPP") {
        const sppDetail = getSelectedSPPDetails();
        setPaymentAmount(String(sppDetail.remaining));
      } else {
        const nonSppDetail = getNonSppDetails(invoiceType);
        setPaymentAmount(String(nonSppDetail.remaining));
      }
    }
  }, [foundStudent, invoiceType, selectedMonth, selectedYear, studentInvoices]);

  // Helper to fetch student invoices for specific year
  const fetchStudentInvoices = async (studentNum: string, year: number) => {
    try {
      const invResponse = await api.get(`/invoices/student/${studentNum}?year=${year}`);
      setStudentInvoices(invResponse.data.data || invResponse.data.allInvoices || []);
    } catch (err) {
      console.error("Gagal mengambil data invoice siswa", err);
    }
  };

  // Auto re-fetch invoices when selected year changes or student changes
  useEffect(() => {
    if (foundStudent) {
      fetchStudentInvoices(foundStudent.studentNumber, selectedYear);
    }
  }, [foundStudent, selectedYear]);

  const handleSearchStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nisQuery.trim()) return;

    setSearchLoading(true);
    setError(null);
    setSuccessMsg(null);
    setFoundStudent(null);
    setReceiptData(null);
    setShowReceiptModal(false);
    setStudentInvoices([]);

    try {
      const response = await api.get(`/students?search=${encodeURIComponent(nisQuery.trim())}`);
      const studentsList: Student[] = response.data.data;
      const match = studentsList.find(
        (s) => s.studentNumber.toLowerCase() === nisQuery.trim().toLowerCase()
      );

      if (match) {
        // useEffect([foundStudent, selectedYear]) will automatically fetch invoices once foundStudent updates
        setFoundStudent(match);
      } else {
        setError("Siswa dengan Nomor Induk tersebut tidak ditemukan");
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal mencari informasi siswa");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundStudent) return;

    setError(null);
    setSuccessMsg(null);
    setReceiptData(null);
    setSubmitLoading(true);

    try {
      const enteredPayment = Number(paymentAmount);
      const payload = {
        studentNumber: foundStudent.studentNumber,
        month: invoiceType === "SPP" || invoiceType === "FULLDAY" ? selectedMonth : 7,
        year: selectedYear,
        invoiceType,
        paymentAmount: enteredPayment,
        paymentMethod: offlinePaymentMethod,
      };

      const response = await api.post("/invoices/pay-offline", payload);
      const rawData = response.data.data?.invoice || response.data.data || {};
      const serverAmountPaid = Number(rawData.amountPaid ?? rawData.amount ?? enteredPayment ?? 0);
      const serverInvoiceAmount = Number(rawData.invoiceAmount ?? rawData.amount ?? serverAmountPaid);
      const serverTotalPaid = Number(rawData.totalPaid ?? serverAmountPaid);
      const serverRemaining =
        rawData.remainingAmount !== undefined
          ? Number(rawData.remainingAmount)
          : Math.max(0, serverInvoiceAmount - serverTotalPaid);
      const serverStatus = rawData.status ?? (serverRemaining <= 0 ? "PAID" : "PENDING");

      const invData = {
        id: rawData.id || rawData.invoiceId || rawData.transactionId || Date.now(),
        invoiceType: rawData.invoiceType || invoiceType,
        month: rawData.month || selectedMonth,
        year: rawData.year || selectedYear,
        amount: serverInvoiceAmount,
        paidAmount: serverAmountPaid,
        totalPaid: serverTotalPaid,
        remainingAmount: serverRemaining,
        paymentMethod: offlinePaymentMethod,
        status: serverStatus,
      };
      setSuccessMsg(
        response.data.message ||
          (offlinePaymentMethod === "TRANSFER"
            ? "Pembayaran transfer bank berhasil diverifikasi & diproses"
            : "Pembayaran tunai berhasil diproses")
      );
      setReceiptData(invData);
      setShowReceiptModal(true);
      
      // Refresh invoices for selected year
      fetchStudentInvoices(foundStudent.studentNumber, selectedYear);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal memproses pembayaran");
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleConfirmSetLunas = async (method: "CASH" | "TRANSFER") => {
    if (!foundStudent || !payModalInvoice) return;
    setPayModalSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const alreadyPaid = (payModalInvoice.transactions || []).reduce((sum, tx) => sum + tx.amount, 0);
      const remainingToPay = Math.max(0, payModalInvoice.amount - alreadyPaid) || payModalInvoice.amount;

      const res = await api.post("/invoices/pay-offline", {
        studentNumber: foundStudent.studentNumber,
        month: payModalInvoice.month,
        year: payModalInvoice.year,
        invoiceType: payModalInvoice.invoiceType,
        paymentAmount: remainingToPay,
        paymentMethod: method,
      });
      const rawData = res.data?.data?.invoice || res.data?.data || {};
      const serverAmountPaid = Number(rawData.amountPaid ?? rawData.amount ?? remainingToPay);
      const serverInvoiceAmount = Number(rawData.invoiceAmount ?? rawData.amount ?? payModalInvoice.amount);
      const serverTotalPaid = Number(rawData.totalPaid ?? alreadyPaid + serverAmountPaid);
      const serverRemaining =
        rawData.remainingAmount !== undefined
          ? Number(rawData.remainingAmount)
          : Math.max(0, serverInvoiceAmount - serverTotalPaid);
      const serverStatus = rawData.status ?? (serverRemaining <= 0 ? "PAID" : "PENDING");

      const invData = {
        id: rawData.id || rawData.invoiceId || payModalInvoice.id || Date.now(),
        invoiceType: payModalInvoice.invoiceType,
        month: payModalInvoice.month,
        year: payModalInvoice.year,
        amount: serverInvoiceAmount,
        paidAmount: serverAmountPaid,
        totalPaid: serverTotalPaid,
        remainingAmount: serverRemaining,
        paymentMethod: method,
        status: serverStatus,
      };
      setPayModalInvoice(null);
      setReceiptData(invData);
      setShowReceiptModal(true);

      fetchStudentInvoices(foundStudent.studentNumber, selectedYear);
      setSuccessMsg(
        `Status tagihan berhasil diperbarui via ${method === "TRANSFER" ? "Transfer Bank" : "Tunai"}! Nota kwitansi resmi telah dibuka.`
      );
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal memproses pelunasan tagihan");
    } finally {
      setPayModalSubmitting(false);
    }
  };

  const openReceiptModalForInvoice = (inv: DBInvoice) => {
    if (!foundStudent) return;
    const lastTx = inv.transactions && inv.transactions.length > 0 ? inv.transactions[inv.transactions.length - 1] : null;
    const paidVal = (inv.transactions || []).reduce((sum, tx) => sum + tx.amount, 0) || inv.amount;
    const remainingVal = inv.status === "PAID" ? 0 : Math.max(0, inv.amount - paidVal);
    const method = resolvePaymentMethod(inv, lastTx);

    const invData = {
      id: inv.id,
      invoiceType: inv.invoiceType,
      month: inv.month,
      year: inv.year,
      amount: inv.amount,
      paidAmount: paidVal,
      totalPaid: paidVal,
      remainingAmount: remainingVal,
      paymentMethod: method,
      status: inv.status,
      midtransOrderId: inv.midtransOrderId,
    };
    setReceiptData(invData);
    setShowReceiptModal(true);
  };

  const handlePrintSingleReceipt = () => {
    const el = document.getElementById("printable-receipt");
    if (!el || !foundStudent) return;
    const printWin = window.open("", "_blank");
    if (!printWin) return;
    printWin.opener = null;
    printWin.document.write(`
      <html>
        <head>
          <title>Kwitansi Bukti Pembayaran Resmi - ${escapeHtml(foundStudent.name)}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap');
            @page { size: auto; margin: 10mm; }
            * { box-sizing: border-box; }
            body { font-family: 'Inter', sans-serif; color: #0f172a; background: #fff; padding: 12px; }
            .print-border-box { border: 1px solid #cbd5e1; padding: 14px; border-radius: 8px; margin-top: 10px; }
            .grid { display: grid; }
            .grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }
            .col-span-4 { grid-column: span 4 / span 4; font-weight: 600; color: #475569; }
            .col-span-1 { grid-column: span 1 / span 1; color: #94a3b8; }
            .col-span-7 { grid-column: span 7 / span 7; font-weight: 700; color: #0f172a; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .flex { display: flex; }
            .items-center { align-items: center; }
            .justify-between { justify-content: space-between; }
            .gap-2 { gap: 8px; }
            .gap-3 { gap: 12px; }
            .gap-4 { gap: 16px; }
            .font-mono { font-family: monospace; }
            .font-bold { font-weight: 700; }
            .font-black { font-weight: 900; }
            .text-xs { font-size: 11px; }
            .text-sm { font-size: 13px; }
            .text-base { font-size: 15px; }
            .text-2xl { font-size: 20px; }
            .border-b { border-bottom: 1px solid #cbd5e1; }
            .border-b-2 { border-bottom: 2px solid #0f172a; }
            .border-t { border-top: 1px solid #cbd5e1; }
            .pb-3 { padding-bottom: 10px; }
            .pt-2 { padding-top: 8px; }
            .pt-4 { padding-top: 14px; }
            .mt-1 { margin-top: 4px; }
            .no-print { display: none !important; }
          </style>
        </head>
        <body>
          <div style="max-width: 600px; margin: 0 auto; border: 1px solid #94a3b8; padding: 18px; border-radius: 8px;">
            ${el.innerHTML}
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const getUnitName = (unitId: number) => {
    return SCHOOL_UNITS.find((u) => u.id === unitId)?.name || `Unit ${unitId}`;
  };

  const openPrintSelectionModal = (targetInv?: DBInvoice) => {
    if (!foundStudent || studentInvoices.length === 0) return;
    let initialKeys: string[] = [];
    if (targetInv) {
      const targetKey = `${targetInv.invoiceType}-${targetInv.month}-${targetInv.year}`;
      initialKeys.push(targetKey);
      for (const inv of studentInvoices) {
        const k = `${inv.invoiceType}-${inv.month}-${inv.year}`;
        if (!initialKeys.includes(k) && initialKeys.length < 4) {
          initialKeys.push(k);
        }
      }
    } else {
      initialKeys = studentInvoices.slice(0, 4).map((i) => `${i.invoiceType}-${i.month}-${i.year}`);
    }
    setSelectedForPrintKeys(initialKeys);
    setIsPrintModalOpen(true);
  };

  const handlePrintReceipt = () => {
    if (!foundStudent) return;
    openPrintSelectionModal();
  };

  const handlePrintReceiptForInvoice = (inv?: DBInvoice, customInvoices?: DBInvoice[]) => {
    if (!foundStudent) return;

    let selectedFourInvoices: DBInvoice[] = [];
    if (customInvoices && customInvoices.length > 0) {
      selectedFourInvoices = customInvoices.slice(0, 4);
    } else if (inv) {
      const currentMonth = inv.month || 7;
      const sameTypeInvoices = studentInvoices.filter(
        (i) => i.invoiceType === inv.invoiceType && i.year === inv.year
      );
      const idx = sameTypeInvoices.findIndex((i) => i.month === currentMonth);
      if (idx !== -1) {
        const startIdx = Math.max(0, Math.min(idx, sameTypeInvoices.length - 4));
        selectedFourInvoices = sameTypeInvoices.slice(startIdx, startIdx + 4);
      }
      if (selectedFourInvoices.length === 0) {
        selectedFourInvoices = [inv];
      }
    }
    if (selectedFourInvoices.length === 0 && studentInvoices.length > 0) {
      selectedFourInvoices = studentInvoices.slice(0, 4);
    }

    const tx = selectedFourInvoices[0]?.transactions && selectedFourInvoices[0].transactions.length > 0
      ? selectedFourInvoices[0].transactions[0]
      : null;
    const fallbackDateStr = tx
      ? new Date(tx.date).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });

    const unitName = SCHOOL_UNITS.find((u) => u.id === foundStudent.schoolUnitId)?.name || "SD";
    const slotItems = selectedFourInvoices.map((itemInv) => {
      const itemTx =
        itemInv.transactions && itemInv.transactions.length > 0
          ? itemInv.transactions[itemInv.transactions.length - 1]
          : null;
      const isOnline =
        itemTx?.paymentMethod === "MIDTRANS" ||
        itemTx?.paymentMethod === "DOKU" ||
        Boolean(itemInv.midtransOrderId) ||
        (itemTx?.description && itemTx.description.toLowerCase().includes("online"));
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
        : fallbackDateStr;
      const periodDesc =
        itemInv.invoiceType === "SPP" || itemInv.invoiceType === "FULLDAY"
          ? `${getInvoiceTypeName(itemInv.invoiceType)} - Bulan ${MONTHS.find((m) => m.value === itemInv.month)?.name} ${itemInv.year}`
          : `${getInvoiceTypeName(itemInv.invoiceType)} - Tahun ${itemInv.year}`;

      return {
        receiptNo: `KW-${itemInv.id || "NEW"}-${foundStudent.studentNumber}`,
        dateStr: itemDateStr,
        isPaid: itemInv.status === "PAID",
        parentName: foundStudent.parent?.name || "Wali Murid",
        studentName: foundStudent.name,
        studentNumber: foundStudent.studentNumber,
        className: foundStudent.className,
        unitName,
        periodDesc,
        paymentMethodLabel: itemMethod,
        amount: itemInv.amount,
        cashierName: user?.name || "Admin Kasir",
      };
    });

    printA4FourSlotReceipt(`Kwitansi Pembayaran A4 (4-in-1) - ${foundStudent.name}`, slotItems);
  };

  // Calculate Net estimation
  const getEstimatedAmount = () => {
    if (!matchingTariff) return 0;
    const discount = foundStudent ? foundStudent.discountAmount : 0;
    return Math.max(0, matchingTariff.amount - discount);
  };

  // Check selected month SPP invoice details
  const getSelectedSPPDetails = () => {
    const inv = studentInvoices.find(
      (i) => i.month === selectedMonth && i.year === selectedYear && i.invoiceType === "SPP"
    );
    if (!inv) return { status: "PENDING", alreadyPaid: 0, remaining: getEstimatedAmount() };
    const paid = (inv.transactions || []).reduce((sum, tx) => sum + tx.amount, 0);
    const targetAmount = inv.amount > 0 ? inv.amount : getEstimatedAmount();

    let remaining = 0;
    if (inv.status === "PAID") {
      remaining = 0;
    } else if (inv.status === "PENDING" && paid >= targetAmount) {
      // Data transaksi lama (phantom transaction) yang tersisa saat status PENDING
      remaining = targetAmount;
    } else {
      remaining = Math.max(0, targetAmount - paid);
    }

    return {
      status: inv.status,
      alreadyPaid: paid,
      remaining,
      invoice: inv
    };
  };

  const sppInfo = getSelectedSPPDetails();
  const nonSppInfo = getNonSppDetails(invoiceType);

  const isCurrentSPPPaid = sppInfo.status === "PAID";
  const isNonSppPaid = nonSppInfo.status === "PAID";

  const getWhatsAppReceiptLink = () => {
    if (!foundStudent || !receiptData) return "#";
    const phone = foundStudent.parent?.phoneNumber || "";
    const cleanPhone = phone.replace(/[^0-9]/g, "");
    const targetPhone = cleanPhone.startsWith("0") ? `62${cleanPhone.slice(1)}` : cleanPhone;
    
    const finalAmount = receiptData.paidAmount ?? receiptData.amount ?? 0;
    const methodInfo = getPaymentMethodDetails(receiptData.paymentMethod, receiptData.midtransOrderId);
    const methodStr = methodInfo.methodLabel;
    const periodStr = receiptData.invoiceType === "SPP" || receiptData.invoiceType === "FULLDAY"
      ? `Bulan ${MONTHS.find(m => m.value === receiptData.month)?.name} ${receiptData.year}`
      : `${getInvoiceTypeName(receiptData.invoiceType)} Tahun ${receiptData.year}`;
      
    const paidNominal = receiptData.paidAmount || receiptData.amount || 0;
    const message = `*KWITANSI BUKTI PEMBAYARAN RESMI*\n` +
      `*SIKUAT - Yayasan Al Uswah Terpadu*\n\n` +
      `Terima kasih, pembayaran SPP/Sekolah putra/putri Anda telah *BERHASIL* dicatat di Kasir Loket.\n\n` +
      `*Rincian Transaksi:*\n` +
      `- *No. Kwitansi:* #KW-${receiptData.year || 2026}-${receiptData.id || receiptData.invoiceId || "-"}\n` +
      `- *Nama Siswa:* ${foundStudent.name}\n` +
      `- *NIS:* ${foundStudent.studentNumber}\n` +
      `- *Unit/Kelas:* ${getUnitName(foundStudent.schoolUnitId)} - ${foundStudent.className}\n` +
      `- *Pembayaran:* ${getInvoiceTypeName(receiptData.invoiceType)} (${periodStr})\n` +
      `- *Nominal Dibayar:* ${formatRupiah(finalAmount)}\n` +
      `- *Terbilang:* ${formatTerbilang(finalAmount)}\n` +
      `- *Metode:* ${methodStr}\n` +
      `- *Status:* ${receiptData.status === "PAID" ? "LUNAS / SAH" : "CICILAN / TERBAYAR SEBAGIAN"}\n` +
      (receiptData.status !== "PAID" && Number(receiptData.remainingAmount || 0) > 0
        ? `- *Sisa Tagihan:* ${formatRupiah(Number(receiptData.remainingAmount))}\n`
        : "") +
      `- *Tanggal:* ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}\n\n` +
      `_Simpan pesan ini sebagai bukti kuitansi digital sah dari SIKUAT Al Uswah Terpadu._`;

    return `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-indigo-400" />
            Kasir Pembayaran Sekolah (Manual / Loket)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Formulir pelunasan tagihan SPP bulanan atau biaya sekolah secara tunai kasir maupun verifikasi transfer bank manual.
          </p>
        </div>
        {!IS_PAYMENT_GATEWAY_MAINTENANCE && (
          <button
            type="button"
            onClick={handleSyncPakasir}
            disabled={syncLoading}
            className="px-3.5 py-2 bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-indigo-300 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50 self-start sm:self-auto"
            title="Sinkronkan status transaksi yang sudah berhasil di gateway Pakasir"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? "animate-spin text-indigo-400" : ""}`} />
            <span>{syncLoading ? "Menyinkronkan..." : "Sinkronkan Status Pakasir"}</span>
          </button>
        )}
      </div>

      {/* Alerts */}
      {successMsg && (
        <div className="flex items-center justify-between bg-emerald-950/40 border border-emerald-500/30 p-3 rounded-lg text-xs text-emerald-400">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          {receiptData && (
            <button
              onClick={() => setShowReceiptModal(true)}
              className="px-2.5 py-1 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-semibold rounded text-[11px] border border-emerald-500/30 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Receipt className="w-3.5 h-3.5" /> Lihat Nota Pembayaran
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 bg-red-950/40 border border-red-500/30 p-3 rounded-lg text-xs text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Layout Split: Left search/form, Right result receipt card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Input Form */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Step 1: Student Lookup */}
          <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl space-y-4 backdrop-blur-md">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-500/15 text-indigo-400 font-bold text-xs">
                1
              </span>
              Cari & Verifikasi Siswa
            </h2>

            <form onSubmit={handleSearchStudent} className="flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Masukkan Nomor Induk Siswa (NIS)..."
                  value={nisQuery}
                  onChange={(e) => setNisQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white pl-9 pr-4 py-2 rounded-lg text-xs focus:outline-none focus:border-indigo-500 placeholder:text-slate-700"
                  disabled={searchLoading || submitLoading}
                />
              </div>
              <button
                type="submit"
                disabled={searchLoading || submitLoading}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg hover:shadow-md transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {searchLoading ? (
                  <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                ) : (
                  "Cari"
                )}
              </button>
            </form>

            {/* Verified Student Details Card */}
            {foundStudent && (
              <div className="bg-slate-950/60 border border-slate-850 p-4 rounded-xl space-y-4 animate-fade-in">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">
                      Siswa Terverifikasi
                    </p>
                    <h3 className="text-sm font-extrabold text-white">
                      {foundStudent.name}
                    </h3>
                    <p className="text-[10px] font-mono text-slate-505">
                      NIS: {foundStudent.studentNumber} • Kelas: {foundStudent.className}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 uppercase">
                    Unit {getUnitName(foundStudent.schoolUnitId)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-slate-900 pt-3 text-[11px] text-slate-400">
                  <div className="space-y-1">
                    <p className="text-slate-500 flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-600" /> Angkatan Masuk
                    </p>
                    <p className="font-semibold text-slate-300">
                      Tahun {foundStudent.enrollmentYear}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-slate-500 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-slate-600" /> Wali / Orang Tua
                    </p>
                    <p className="font-semibold text-slate-300">
                      {foundStudent.parent.name} ({foundStudent.parent.phoneNumber})
                    </p>
                  </div>
                </div>

                {/* Potongan SPP Alert */}
                {foundStudent.discountAmount > 0 && (
                  <div className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg text-[11px] text-amber-400 flex items-center gap-2">
                    <Calculator className="w-4 h-4 shrink-0" />
                    <span>Siswa ini mendapatkan potongan tarif SPP sebesar <b>{formatRupiah(foundStudent.discountAmount)}</b>.</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Step 2: Payment Form */}
          {foundStudent && (
            <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl space-y-4 backdrop-blur-md animate-fade-in">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-500/15 text-indigo-400 font-bold text-xs">
                  2
                </span>
                Detail & Input Pembayaran Tunai
              </h2>

              <form onSubmit={handleProcessPayment} className="space-y-4 text-xs">
                {/* Select Invoice Type */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-300">Jenis Pembayaran</label>
                  <select
                    value={invoiceType}
                    onChange={(e) => setInvoiceType(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="SPP">SPP Bulanan (SPP)</option>
                    <option value="FULLDAY">Biaya Fullday Bulanan (KB & RA)</option>
                    <option value="UANG_PENGEMBANGAN">Cicilan Uang Pengembangan</option>
                    <option value="UANG_PERALATAN">Uang Peralatan</option>
                    <option value="EKSTRAKURIKULER">Uang Ekstrakurikuler (Ekskul)</option>
                    <option value="DAFTAR_ULANG">Uang Daftar Ulang</option>
                    <option value="SERAGAM">Uang Seragam</option>
                  </select>
                </div>

                {/* Select Month and Year for SPP or FULLDAY */}
                {invoiceType === "SPP" || invoiceType === "FULLDAY" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-300">Bulan SPP</label>
                      <select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
                      >
                        {MONTHS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-slate-300">Tahun SPP</label>
                      <input
                        type="number"
                        min="2000"
                        max="9999"
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Tahun Periode/Angkatan</label>
                    <input
                      type="number"
                      min="2000"
                      max="9999"
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(Number(e.target.value))}
                      className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                )}

                {/* Status & Billing summary card */}
                <div className="bg-slate-950 border border-slate-850 p-3.5 rounded-xl space-y-2 text-[11px]">
                  {invoiceType === "SPP" ? (
                    <>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Status SPP Bulan Terpilih</span>
                        <span className={`font-bold ${
                          sppInfo.status === "PAID"
                            ? "text-emerald-400"
                            : sppInfo.status === "PARTIALLY_PAID"
                            ? "text-amber-400"
                            : "text-red-400"
                        }`}>
                          {sppInfo.status === "PAID" ? "Lunas" : sppInfo.status === "PARTIALLY_PAID" ? "Dicicil" : "Belum Dibayar"}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Tarif Dasar SPP Angkatan</span>
                        <span className="text-slate-200 font-mono">
                          {matchingTariff ? formatRupiah(matchingTariff.amount) : "Belum Diatur"}
                        </span>
                      </div>
                      {foundStudent.discountAmount > 0 && (
                        <div className="flex justify-between items-center text-amber-400 font-semibold">
                          <span>Potongan Diskon SPP</span>
                          <span className="font-mono">
                            -{formatRupiah(foundStudent.discountAmount)}
                          </span>
                        </div>
                      )}
                      <div className="border-t border-slate-900 pt-2 flex justify-between items-center text-xs font-bold">
                        <span className="text-white">Total Yang Harus Dibayar</span>
                        <span className="text-emerald-400 font-mono">{formatRupiah(sppInfo.remaining)}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      {invoiceType === "EKSTRAKURIKULER" && foundStudent.schoolUnitId === 3 && foundStudent.sdExtracurriculars && foundStudent.sdExtracurriculars.length > 0 && (
                        <div className="bg-slate-900/50 p-2.5 rounded-lg border border-slate-950 mb-2.5 space-y-1">
                          <p className="text-[9px] text-slate-500 font-extrabold uppercase tracking-wide">Daftar Eskul SD Pilihan:</p>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {foundStudent.sdExtracurriculars.map((e: any) => (
                              <span key={e.id} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-violet-650/10 text-violet-400 border border-violet-500/20">
                                {e.name} ({formatRupiah(e.fee)})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Status {getInvoiceTypeName(invoiceType)}</span>
                        <span className={`font-bold ${
                          nonSppInfo.status === "PAID"
                            ? "text-emerald-400"
                            : nonSppInfo.status === "PARTIALLY_PAID"
                            ? "text-amber-400"
                            : "text-red-400"
                        }`}>
                          {nonSppInfo.status === "PAID" ? "Lunas" : nonSppInfo.status === "PARTIALLY_PAID" ? "Tercicil" : "Belum Dibayar"}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Tarif Dasar</span>
                        <span className="text-slate-200 font-mono">{formatRupiah(nonSppInfo.baseAmount)}</span>
                      </div>
                      {nonSppInfo.discountApplied > 0 && (
                        <div className="flex justify-between items-center text-amber-400 font-semibold">
                          <span>Potongan Diskon</span>
                          <span className="font-mono">-{formatRupiah(nonSppInfo.discountApplied)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400">Sudah Dibayar</span>
                        <span className="text-slate-200 font-mono">{formatRupiah(nonSppInfo.alreadyPaid)}</span>
                      </div>
                      <div className="border-t border-slate-900 pt-2 flex justify-between items-center text-xs font-bold">
                        <span className="text-white">Sisa Tagihan {getInvoiceTypeName(invoiceType)}</span>
                        <span className="text-amber-400 font-mono">{formatRupiah(nonSppInfo.remaining)}</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Payment Method selector */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-300">Metode Pembayaran</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setOfflinePaymentMethod("CASH")}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        offlinePaymentMethod === "CASH"
                          ? "bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-sm"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <span>💵 Tunai (Kasir / Cash)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOfflinePaymentMethod("TRANSFER")}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        offlinePaymentMethod === "TRANSFER"
                          ? "bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-sm"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <span>🏦 Transfer Bank (TF Manual)</span>
                    </button>
                  </div>
                </div>

                {/* Amount input field */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-300">
                    {offlinePaymentMethod === "TRANSFER" ? "Nominal Transfer Terverifikasi (IDR)" : "Nominal Uang Tunai Diterima (IDR)"}
                  </label>
                  <input
                    type="number"
                    placeholder="Masukkan nominal bayar..."
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white px-3 py-2 rounded-lg font-mono text-sm focus:outline-none focus:border-indigo-500"
                    disabled={invoiceType === "SPP"}
                  />
                  {invoiceType === "SPP" && (
                    <span className="text-[9px] text-slate-500 block italic">Nominal SPP terkunci otomatis sesuai tarif dasar unit & persentase diskon siswa.</span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={
                    submitLoading ||
                    (invoiceType === "SPP" ? (!matchingTariff || sppInfo.status === "PAID") : nonSppInfo.status === "PAID") ||
                    !paymentAmount || Number(paymentAmount) <= 0
                  }
                  className="w-full py-3 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer mt-4"
                >
                  {submitLoading ? (
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <span>
                        {invoiceType === "SPP" 
                          ? (sppInfo.status === "PAID" 
                              ? "Tagihan SPP Sudah Lunas" 
                              : offlinePaymentMethod === "TRANSFER" ? "Verifikasi & Catat Pembayaran Transfer" : "Proses Pembayaran Tunai") 
                          : (nonSppInfo.status === "PAID" 
                              ? `${getInvoiceTypeName(invoiceType)} Sudah Lunas` 
                              : offlinePaymentMethod === "TRANSFER" ? "Verifikasi & Catat Transfer" : "Proses Pembayaran")}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Right Column: Receipt output card */}
        <div className="lg:col-span-5">
          {receiptData ? (
            <div className="bg-slate-900/40 border border-slate-800/80 p-6 rounded-2xl space-y-6 backdrop-blur-md text-xs relative overflow-hidden animate-fade-in">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>

              <div className="text-center space-y-2 pb-4 border-b border-slate-800/50">
                <img src="/logo-sikuat.png" alt="Logo SIKUAT" className="w-12 h-12 mx-auto object-contain mb-1" />
                <h3 className="text-sm font-extrabold text-white tracking-wide">
                  NOTA PEMBAYARAN RESMI SIKUAT
                </h3>
                <p className="text-[10px] text-amber-400 font-semibold tracking-wide">
                  Sistem Informasi Keuangan Al Uswah Terpadu
                </p>
              </div>

              {/* Receipt Details */}
              <div className="space-y-3 text-[11px] text-slate-400">
                <div className="flex justify-between">
                  <span className="text-slate-500">No. Invoice ID</span>
                  <span className="font-mono font-bold text-white">#INV-{receiptData.id || receiptData.invoiceId || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Nama Siswa</span>
                  <span className="font-semibold text-slate-300">{foundStudent?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">NIS / Kelas</span>
                  <span className="font-mono text-slate-300">{foundStudent?.studentNumber} ({foundStudent?.className})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Unit Sekolah</span>
                  <span className="font-semibold text-slate-300">
                    {foundStudent ? getUnitName(foundStudent.schoolUnitId) : ""}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Jenis Pembayaran</span>
                  <span className="font-semibold text-indigo-400 font-mono bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/15">
                    {receiptData.invoiceType}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Periode</span>
                  <span className="font-semibold text-white">
                    {MONTHS.find((m) => m.value === receiptData.month)?.name} {receiptData.year}
                  </span>
                </div>
                
                <div className="border-t border-slate-850 pt-3 flex justify-between">
                  <span className="text-slate-500">Total Tagihan</span>
                  <span className="text-slate-300 font-mono">{formatRupiah(receiptData.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Metode Bayar</span>
                  <span className="font-semibold text-indigo-300">
                    {getPaymentMethodDetails(receiptData.paymentMethod, receiptData.midtransOrderId).badgeText}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status Bayar</span>
                  <span className={`font-bold ${receiptData.status === "PAID" ? "text-emerald-400" : "text-amber-400"}`}>
                    {receiptData.status === "PAID" ? "Lunas" : "Sebagian (Cicilan)"}
                  </span>
                </div>
                
                <div className="border-t border-slate-850 pt-3 flex justify-between items-center">
                  <span className="text-xs font-bold text-white uppercase">Nominal Diterima</span>
                  <span className="text-base font-black text-emerald-400 font-mono">
                    {formatRupiah(receiptData.paidAmount ?? receiptData.amount ?? 0)}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-800/50 flex flex-col gap-2.5">
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowReceiptModal(true)}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all text-center cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Receipt className="w-4 h-4" /> Buka Modal Nota
                  </button>
                  <a
                    href={getWhatsAppReceiptLink()}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all text-center cursor-pointer flex items-center justify-center gap-1.5"
                    title="Kirim Bukti Pembayaran ke WhatsApp Ortu"
                  >
                    <MessageCircle className="w-4 h-4" /> WA Ortu
                  </a>
                </div>
                
                <button
                  onClick={() => {
                    setFoundStudent(null);
                    setReceiptData(null);
                    setShowReceiptModal(false);
                    setNisQuery("");
                  }}
                  className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl transition-all text-center cursor-pointer text-xs"
                >
                  + Transaksi Baru
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900/20 border border-slate-800/50 border-dashed p-12 rounded-2xl text-center text-slate-650 flex flex-col items-center justify-center h-full min-h-[300px]">
              <Receipt className="w-12 h-12 text-slate-700 mb-3" />
              <p className="font-semibold text-slate-500">Kuitansi / Nota Pembayaran</p>
              <p className="text-[10px] text-slate-600 max-w-xs mt-1 leading-normal">
                Cari siswa berdasarkan NIS dan tentukan jenis pembayaran untuk mencatat transaksi serta mencetak kwitansi nota resmi.
              </p>
            </div>
          )}
        </div>

      </div>

      {/* Daftar Tagihan Siswa Section */}
      {foundStudent && (
        <div className="bg-slate-900/40 border border-slate-800/80 p-6 rounded-2xl space-y-4 backdrop-blur-md">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Receipt className="w-5 h-5 text-indigo-400" />
            Daftar Tagihan & Status Pembayaran (Tahun Ajaran/Kalender {selectedYear})
          </h2>
          <p className="text-xs text-slate-400">
            Daftar seluruh tagihan aktif untuk siswa ini. Admin dapat secara langsung mengubah status pembayaran atau menghapus data pembayaran untuk melakukan reset.
          </p>

          <div className="overflow-x-auto border border-slate-800/60 rounded-xl">
            {studentInvoices.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">Tidak ada tagihan yang ditemukan untuk tahun {selectedYear}.</p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="px-4 py-3">Tagihan</th>
                    <th className="px-4 py-3">Bulan/Tahun</th>
                    <th className="px-4 py-3 text-right">Nominal Tagihan</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Aksi Administrasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 text-slate-300">
                  {studentInvoices.map((inv) => {
                    const isPaid = inv.status === "PAID";
                    return (
                      <tr key={`${inv.invoiceType}-${inv.month}-${inv.year}`} className="hover:bg-slate-800/10">
                        <td className="px-4 py-3 font-semibold text-white">
                          {getInvoiceTypeName(inv.invoiceType)}
                        </td>
                        <td className="px-4 py-3">
                          {inv.invoiceType === "SPP" || inv.invoiceType === "FULLDAY"
                            ? `${MONTHS.find((m) => m.value === inv.month)?.name} ${inv.year}`
                            : `Tahun ${inv.year}`}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-200">
                          {formatRupiah(inv.amount)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              inv.status === "PAID"
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                : inv.status === "PARTIALLY_PAID"
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : "bg-red-500/10 text-red-400 border border-red-500/20"
                            }`}>
                              {inv.status === "PAID" ? "Lunas" : inv.status === "PARTIALLY_PAID" ? "Dicicil" : "Belum Lunas"}
                            </span>
                            {inv.status === "PAID" && (
                              <span className="text-[9px] font-bold text-indigo-400 font-mono">
                                {inv.midtransOrderId || (inv.transactions && inv.transactions.some(t => t.paymentMethod === "MIDTRANS"))
                                  ? "⚡ Online (Pakasir)"
                                  : inv.transactions && inv.transactions.some(t => t.paymentMethod === "TRANSFER")
                                  ? "🏦 Transfer Bank"
                                  : "💵 Tunai Kasir"}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {!isPaid ? (
                              <>
                                <button
                                  onClick={() => setPayModalInvoice(inv)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer"
                                >
                                  Set Lunas
                                </button>
                                 {inv.id && (
                                   <button
                                     onClick={async () => {
                                       if (confirm(`Apakah Anda yakin ingin MENGHAPUS data tagihan beserta riwayat transaksinya dari database? Tindakan ini tidak dapat dibatalkan.`)) {
                                         try {
                                           await api.delete(`/invoices/${inv.id}`);
                                           fetchStudentInvoices(foundStudent.studentNumber, selectedYear);
                                           setReceiptData(null);
                                           setShowReceiptModal(false);
                                           setSuccessMsg("Data tagihan berhasil dihapus sepenuhnya!");
                                         } catch (err: any) {
                                           alert(err.response?.data?.message || "Gagal menghapus tagihan");
                                         }
                                       }
                                     }}
                                     className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer"
                                     title="Hapus data tagihan ini dari database"
                                   >
                                     Hapus
                                   </button>
                                 )}
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => openReceiptModalForInvoice(inv)}
                                  className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer flex items-center gap-1 inline-flex"
                                  title="Buka Nota Kwitansi Resmi Digital"
                                >
                                  <Receipt className="w-3 h-3" /> Nota
                                </button>
                                <button
                                  onClick={() => openPrintSelectionModal(inv)}
                                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer flex items-center gap-1 inline-flex border border-slate-700"
                                  title="Pilih dan cetak kwitansi A4 (4-in-1)"
                                >
                                  <Printer className="w-3 h-3" /> Cetak A4
                                </button>
                                <button
                                  onClick={async () => {
                                    if (confirm(`Apakah Anda yakin ingin membatalkan pelunasan tagihan ini (Set Belum Lunas)? Semua riwayat transaksi kasir untuk tagihan ini akan terhapus.`)) {
                                      try {
                                        await api.put(`/invoices/${inv.id}/status`, { status: "PENDING" });
                                        fetchStudentInvoices(foundStudent.studentNumber, selectedYear);
                                        setReceiptData(null);
                                        setShowReceiptModal(false);
                                        setSuccessMsg("Status pembayaran berhasil diubah menjadi Belum Lunas!");
                                      } catch (err: any) {
                                        alert(err.response?.data?.message || "Gagal mengubah status");
                                      }
                                    }
                                  }}
                                  className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer"
                                >
                                  Reset
                                </button>
                                <button
                                  onClick={async () => {
                                    if (confirm(`Apakah Anda yakin ingin MENGHAPUS data tagihan beserta riwayat transaksinya dari database? Tindakan ini tidak dapat dibatalkan.`)) {
                                      try {
                                        await api.delete(`/invoices/${inv.id}`);
                                        fetchStudentInvoices(foundStudent.studentNumber, selectedYear);
                                        setReceiptData(null);
                                        setShowReceiptModal(false);
                                        setSuccessMsg("Data tagihan berhasil dihapus sepenuhnya!");
                                      } catch (err: any) {
                                        alert(err.response?.data?.message || "Gagal menghapus tagihan");
                                      }
                                    }
                                  }}
                                  className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition-all text-[10px] cursor-pointer"
                                  title="Hapus permanen invoice"
                                >
                                  Hapus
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
        </div>
      )}

      {/* Pop-Up Modal Official Nota Pembayaran SIKUAT */}
      {showReceiptModal && receiptData && foundStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fade-in no-print">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden relative text-slate-100 animate-scale-up">
            
            {/* Modal Top Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-slate-950 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-400" />
                <span className="font-bold text-sm text-white">Kwitansi Nota Pembayaran Resmi</span>
              </div>
              <button
                onClick={() => setShowReceiptModal(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Receipt Body - Formal Indonesian Kwitansi Format */}
            <div id="printable-receipt" className="p-6 space-y-5 text-xs bg-slate-900">
              
              {/* Kop Surat Resmi */}
              <div className="flex items-center justify-between border-b-2 border-slate-700 pb-3 print-header-line">
                <div className="flex items-center gap-3">
                  <img src="/logo-sikuat.png" alt="SIKUAT Logo" className="w-14 h-14 object-contain" />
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
                  <span className={`inline-block px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider border ${
                    receiptData.status === "PAID"
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                  }`}>
                    {receiptData.status === "PAID" ? "LUNAS / SAH" : "TERBAYAR SEBAGIAN"}
                  </span>
                  <p className="text-[10px] font-mono text-slate-300 font-bold mt-1">
                    No. Kwitansi: #KW-{receiptData.year || 2026}-{receiptData.id || receiptData.invoiceId || "-"}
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
                  <span className="col-span-7 font-bold text-white">{foundStudent.parent.name}</span>
                </div>

                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-400 font-semibold">Nama Siswa / NIS</span>
                  <span className="col-span-1 text-slate-500">:</span>
                  <span className="col-span-7 font-semibold text-slate-200">
                    {foundStudent.name} <span className="font-mono text-indigo-400">({foundStudent.studentNumber})</span>
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-400 font-semibold">Unit Sekolah & Kelas</span>
                  <span className="col-span-1 text-slate-500">:</span>
                  <span className="col-span-7 text-slate-200">
                    Unit {getUnitName(foundStudent.schoolUnitId)} • Kelas {foundStudent.className}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-400 font-semibold">Guna Pembayaran</span>
                  <span className="col-span-1 text-slate-500">:</span>
                  <span className="col-span-7 font-bold text-emerald-400">
                    {receiptData.invoiceType === "SPP" 
                      ? `Pembayaran SPP Bulanan - ${MONTHS.find(m => m.value === receiptData.month)?.name} ${receiptData.year}`
                      : receiptData.invoiceType === "FULLDAY"
                      ? `Biaya Fullday Bulanan - ${MONTHS.find(m => m.value === receiptData.month)?.name} ${receiptData.year}`
                      : `${getInvoiceTypeName(receiptData.invoiceType)} ${receiptData.year}`}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2">
                  <span className="col-span-4 text-slate-400 font-semibold">Metode Pembayaran</span>
                  <span className="col-span-1 text-slate-500">:</span>
                  <span className="col-span-7 font-bold text-indigo-400">
                    {getPaymentMethodDetails(receiptData.paymentMethod, receiptData.midtransOrderId).methodLabel}
                  </span>
                </div>

                <div className="grid grid-cols-12 gap-2 border-t border-slate-850 pt-2.5">
                  <span className="col-span-4 text-slate-400 font-semibold">Terbilang</span>
                  <span className="col-span-1 text-slate-500">:</span>
                  <span className="col-span-7 italic font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                    {formatTerbilang(Number(receiptData.paidAmount ?? receiptData.amount ?? 0))}
                  </span>
                </div>

                {receiptData.status !== "PAID" && Number(receiptData.remainingAmount || 0) > 0 && (
                  <div className="grid grid-cols-12 gap-2 border-t border-slate-850 pt-2.5">
                    <span className="col-span-4 text-slate-400 font-semibold">Total / Sisa Tagihan</span>
                    <span className="col-span-1 text-slate-500">:</span>
                    <span className="col-span-7 font-mono text-amber-300 font-bold">
                      {formatRupiah(Number(receiptData.amount || 0))} (Sisa: {formatRupiah(Number(receiptData.remainingAmount || 0))})
                    </span>
                  </div>
                )}
              </div>

              {/* Banner Total Jumlah Rp & Tanda Tangan */}
              {(() => {
                const methodInfo = getPaymentMethodDetails(receiptData.paymentMethod, receiptData.midtransOrderId);
                return (
                  <>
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
                          {formatRupiah(Number(receiptData.paidAmount ?? receiptData.amount ?? 0))}
                        </span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800 grid grid-cols-2 gap-4 items-end text-[11px]">
                      <div className="space-y-1 text-[10px] text-slate-500">
                        <p className="italic">Catatan:</p>
                        <p className="text-slate-400">{methodInfo.noteText}</p>
                        <p className="text-slate-400">• Kuitansi ini dicetak secara digital oleh SIKUAT Al Uswah Terpadu.</p>
                      </div>

                      <div className="text-center space-y-3">
                        <p className="text-[10px] text-slate-400 font-semibold">
                          Surabaya, {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                        </p>
                        <div className={`inline-block border-2 px-4 py-1.5 rounded-lg text-center shadow-inner ${
                          receiptData.status === "PAID"
                            ? "border-emerald-500/50 bg-emerald-500/10"
                            : "border-amber-500/50 bg-amber-500/10"
                        }`}>
                          <p className={`text-xs font-black tracking-wider ${
                            receiptData.status === "PAID" ? "text-emerald-400" : "text-amber-400"
                          }`}>
                            {receiptData.status === "PAID" ? "TERBAYAR LUNAS" : "CICILAN DITERIMA"}
                          </p>
                          <p className="text-[9px] text-slate-400 font-mono mt-0.5">
                            {methodInfo.type === "MIDTRANS" ? "GATEWAY PAKASIR" : "KASIR SIKUAT"}
                          </p>
                        </div>
                        <p className="text-xs font-extrabold text-white underline decoration-slate-600">
                          {methodInfo.type === "MIDTRANS" ? "Sistem Gateway Online (Terverifikasi)" : (user?.name || "Super Admin Yayasan")}
                        </p>
                      </div>
                    </div>
                  </>
                );
              })()}

            </div>

            {/* Modal Bottom Buttons */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center gap-2.5 no-print">
              <button
                onClick={handlePrintSingleReceipt}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                title="Cetak lembar kuitansi ini langsung"
              >
                <Printer className="w-4 h-4" /> Cetak Kwitansi Ini
              </button>
              <button
                onClick={() => {
                  const targetInv = studentInvoices.find(
                    (i) => i.invoiceType === receiptData.invoiceType && i.month === receiptData.month && i.year === receiptData.year
                  );
                  openPrintSelectionModal(targetInv);
                }}
                className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white font-bold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                title="Cetak format gabungan 4 kwitansi per lembar A4"
              >
                <Printer className="w-4 h-4" /> Format A4 (4-in-1)
              </button>
              <a
                href={getWhatsAppReceiptLink()}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs"
              >
                <MessageCircle className="w-4 h-4" /> WA Ortu
              </a>
              <button
                onClick={() => setShowReceiptModal(false)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl transition-all text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal Selection Kwitansi A4 */}
      {isPrintModalOpen && foundStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in text-xs">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative space-y-4">
            <button
              onClick={() => setIsPrintModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Printer className="w-5 h-5 text-indigo-400" />
              Pilih Kwitansi untuk Cetak A4 (Maksimal 4)
            </h2>
            <p className="text-xs text-slate-400">
              Centang hingga 4 tagihan/bulan milik <b>{foundStudent.name}</b> yang ingin dicetak bersama dalam 1 lembar kertas A4:
            </p>

            <div className="max-h-60 overflow-y-auto space-y-2 border border-slate-800 p-3 rounded-xl bg-slate-950">
              {studentInvoices.map((inv) => {
                const key = `${inv.invoiceType}-${inv.month}-${inv.year}`;
                const isChecked = selectedForPrintKeys.includes(key);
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
                            setSelectedForPrintKeys(selectedForPrintKeys.filter((k) => k !== key));
                          } else {
                            if (selectedForPrintKeys.length >= 4) {
                              alert("Maksimal 4 kwitansi dalam 1 lembar kertas A4");
                              return;
                            }
                            setSelectedForPrintKeys([...selectedForPrintKeys, key]);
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
                {selectedForPrintKeys.length} / 4 kwitansi terpilih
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
                    if (selectedForPrintKeys.length === 0) {
                      alert("Pilih minimal 1 kwitansi untuk dicetak");
                      return;
                    }
                    const targetInvs = studentInvoices.filter((i) =>
                      selectedForPrintKeys.includes(`${i.invoiceType}-${i.month}-${i.year}`)
                    );
                    setIsPrintModalOpen(false);
                    handlePrintReceiptForInvoice(targetInvs[0], targetInvs);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-md transition-all text-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> Cetak Lembar A4 ({selectedForPrintKeys.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <PaymentMethodModal
        isOpen={Boolean(payModalInvoice)}
        title="Konfirmasi Pelunasan Tagihan"
        subtitle={
          payModalInvoice && foundStudent
            ? `Pilih metode pembayaran untuk melunasi ${getInvoiceTypeName(payModalInvoice.invoiceType)} atas nama ${foundStudent.name}. Klik Batal untuk membatalkan.`
            : undefined
        }
        amountText={
          payModalInvoice
            ? formatRupiah(
                Math.max(
                  0,
                  payModalInvoice.amount -
                    (payModalInvoice.transactions || []).reduce((sum, tx) => sum + tx.amount, 0)
                ) || payModalInvoice.amount
              )
            : undefined
        }
        loading={payModalSubmitting}
        onSelect={handleConfirmSetLunas}
        onCancel={() => setPayModalInvoice(null)}
      />

    </div>
  );
}
