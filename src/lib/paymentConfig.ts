// Konfigurasi terpusat Payment Gateway & Transfer Manual (Siap Migrasi DOKU)
// Seluruh detail rekening & WhatsApp admin dapat diubah melalui environment variable VITE_*.

export const IS_PAYMENT_GATEWAY_MAINTENANCE =
  import.meta.env.VITE_PAYMENT_GATEWAY_ENABLED !== "true";

export const PAYMENT_GATEWAY_PROVIDER =
  (import.meta.env.VITE_PAYMENT_GATEWAY_PROVIDER as string | undefined)?.trim() || "DOKU";

export const MANUAL_TRANSFER_CONFIG = {
  bankName:
    (import.meta.env.VITE_MANUAL_BANK_NAME as string | undefined)?.trim() ||
    "BSI (Bank Syariah Indonesia)",
  bankShortName:
    (import.meta.env.VITE_MANUAL_BANK_SHORT_NAME as string | undefined)?.trim() || "BSI",
  accountNumber:
    (import.meta.env.VITE_MANUAL_BANK_ACCOUNT as string | undefined)?.trim() || "7356970432",
  accountHolder:
    (import.meta.env.VITE_MANUAL_BANK_HOLDER as string | undefined)?.trim() || "Yayasan Al-Uswah",
  adminWhatsAppNumber:
    (import.meta.env.VITE_ADMIN_WHATSAPP_NUMBER as string | undefined)?.trim() || "6289678331076",
  adminWhatsAppDisplay:
    (import.meta.env.VITE_ADMIN_WHATSAPP_DISPLAY as string | undefined)?.trim() ||
    "+62 896-7833-1076",
} as const;

export function buildAdminWhatsAppUrl(message: string): string {
  const digitsOnly = MANUAL_TRANSFER_CONFIG.adminWhatsAppNumber.replace(/[^0-9]/g, "");
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
}
