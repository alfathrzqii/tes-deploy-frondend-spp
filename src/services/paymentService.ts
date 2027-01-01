import { api } from "@/lib/api";

export interface PaymentStudent {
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

export interface SppTariffItem {
  id: number;
  schoolUnitId: number;
  enrollmentYear: number;
  amount: number;
}

export interface InvoiceTransaction {
  id: number;
  amount: number;
  date: string;
  paymentMethod: string;
  description?: string;
}

export type PaymentInvoiceType =
  | "SPP"
  | "EKSTRAKURIKULER"
  | "UANG_PERALATAN"
  | "DAFTAR_ULANG"
  | "SERAGAM"
  | "UANG_PENGEMBANGAN"
  | "KEGIATAN"
  | "LAINNYA"
  | "FULLDAY";

export interface DBInvoice {
  id: number;
  studentId: number;
  invoiceType: PaymentInvoiceType;
  month: number;
  year: number;
  baseAmount: number;
  discountApplied: number;
  amount: number;
  status: "PENDING" | "PARTIALLY_PAID" | "PAID" | "VOID";
  transactions: InvoiceTransaction[];
  midtransOrderId?: string | null;
}

export interface PaymentReceiptData {
  id: number;
  invoiceId?: number;
  invoiceType: string;
  month: number;
  year: number;
  amount: number;
  paidAmount?: number;
  totalPaid?: number;
  remainingAmount?: number;
  paymentMethod: string;
  midtransOrderId?: string | null;
  status: string;
}

export interface OfflinePaymentPayload {
  studentNumber: string;
  month: number;
  year: number;
  invoiceType: string;
  paymentAmount: number;
  paymentMethod: "CASH" | "TRANSFER";
}

export const PAYMENT_SCHOOL_UNITS = [
  { id: 1, name: "KB" },
  { id: 2, name: "RA" },
  { id: 3, name: "SD" },
  { id: 4, name: "TPA" },
] as const;

export function getPaymentUnitName(unitId: number): string {
  return PAYMENT_SCHOOL_UNITS.find((u) => u.id === unitId)?.name || `Unit ${unitId}`;
}

export function getInvoiceTypeLabel(type: string): string {
  if (type === "SPP") return "SPP Bulanan";
  if (type === "UANG_PENGEMBANGAN") return "Uang Pengembangan";
  if (type === "UANG_PERALATAN") return "Uang Peralatan";
  if (type === "EKSTRAKURIKULER") return "Uang Ekstrakurikuler (Ekskul)";
  if (type === "DAFTAR_ULANG") return "Uang Daftar Ulang";
  if (type === "SERAGAM") return "Uang Seragam";
  if (type === "FULLDAY") return "Biaya Fullday Bulanan";
  return type;
}

export function resolvePaymentMethod(
  inv: DBInvoice,
  tx?: InvoiceTransaction | null
): "MIDTRANS" | "TRANSFER" | "CASH" {
  if (tx?.paymentMethod) {
    const pm = String(tx.paymentMethod).toUpperCase();
    if (pm === "MIDTRANS" || pm === "DOKU" || pm === "ONLINE" || pm === "PAKASIR" || pm === "QRIS") {
      return "MIDTRANS";
    }
    if (pm === "TRANSFER") return "TRANSFER";
    if (pm === "CASH") return "CASH";
  }
  if (
    tx?.description &&
    (tx.description.toLowerCase().includes("online") ||
      tx.description.toLowerCase().includes("pakasir") ||
      tx.description.toLowerCase().includes("doku"))
  ) {
    return "MIDTRANS";
  }
  if (inv.midtransOrderId) {
    return "MIDTRANS";
  }
  return "CASH";
}

export function getPaymentMethodDetails(method: string, midtransOrderId?: string | null) {
  const m = String(method || "").toUpperCase();
  if (
    m === "MIDTRANS" ||
    m === "DOKU" ||
    m === "ONLINE" ||
    m === "PAKASIR" ||
    m === "QRIS" ||
    Boolean(midtransOrderId)
  ) {
    return {
      type: "MIDTRANS",
      badgeText: "Portal Online (QRIS / Gateway)",
      amountTitle: "Jumlah Nominal Pembayaran Online Diterima",
      methodLabel: "Portal Online (QRIS / Gateway)",
      noteText:
        "• Simpan kuitansi ini sebagai bukti pembayaran transaksi online yang sah.",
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

export const paymentService = {
  async fetchSppTariffs(): Promise<SppTariffItem[]> {
    const response = await api.get("/spp-tariffs");
    return response.data.data || [];
  },

  async searchStudents(query: string): Promise<PaymentStudent[]> {
    const response = await api.get(`/students?search=${encodeURIComponent(query.trim())}`);
    return response.data.data || [];
  },

  async fetchStudentInvoices(studentNumber: string, year?: number): Promise<DBInvoice[]> {
    const url =
      year !== undefined
        ? `/invoices/student/${studentNumber}?year=${year}`
        : `/invoices/student/${studentNumber}`;
    const response = await api.get(url);
    return response.data.data || response.data.allInvoices || [];
  },

  async submitOfflinePayment(payload: OfflinePaymentPayload): Promise<{
    message?: string;
    data?: Record<string, unknown>;
  }> {
    const response = await api.post("/invoices/pay-offline", payload);
    return response.data;
  },

  async syncPakasir(studentNumber?: string): Promise<{ message?: string }> {
    const payload = studentNumber ? { studentNumber } : {};
    const response = await api.post("/invoices/pakasir/sync", payload);
    return response.data;
  },

  async updateInvoiceStatus(invoiceId: number, status: "PENDING" | "PAID"): Promise<void> {
    await api.put(`/invoices/${invoiceId}/status`, { status });
  },

  async deleteInvoice(invoiceId: number): Promise<void> {
    await api.delete(`/invoices/${invoiceId}`);
  },
};
