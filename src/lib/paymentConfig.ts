// Mode Pemeliharaan (Maintenance) Layanan Payment Gateway Online
// Pakasir saat ini sudah tidak beroperasi; migrasi ke DOKU sedang diproses.
// Set VITE_PAYMENT_GATEWAY_ENABLED="true" di environment jika payment gateway sudah aktif kembali.
export const IS_PAYMENT_GATEWAY_MAINTENANCE =
  import.meta.env.VITE_PAYMENT_GATEWAY_ENABLED !== "true";
