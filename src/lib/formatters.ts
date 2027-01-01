/**
 * Utilitas pemformatan bersama SIKUAT (Rupiah, nama bulan, dan terbilang).
 */

export interface MonthOption {
  value: number;
  name: string;
}

export const MONTHS: MonthOption[] = [
  { value: 1, name: "Januari" },
  { value: 2, name: "Februari" },
  { value: 3, name: "Maret" },
  { value: 4, name: "April" },
  { value: 5, name: "Mei" },
  { value: 6, name: "Juni" },
  { value: 7, name: "Juli" },
  { value: 8, name: "Agustus" },
  { value: 9, name: "September" },
  { value: 10, name: "Oktober" },
  { value: 11, name: "November" },
  { value: 12, name: "Desember" },
];

export function getMonthName(month: number): string {
  return MONTHS.find((m) => m.value === month)?.name || String(month);
}

export function formatRupiah(value: number): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeVal);
}

const ANGKA_DASAR = [
  "",
  "Satu",
  "Dua",
  "Tiga",
  "Empat",
  "Lima",
  "Enam",
  "Tujuh",
  "Delapan",
  "Sembilan",
  "Sepuluh",
  "Sebelas",
];

function terbilangPositive(count: number): string {
  if (count < 12) return ANGKA_DASAR[count] || "";
  if (count < 20) return `${terbilangPositive(count - 10)} Belas`;
  if (count < 100) {
    return `${terbilangPositive(Math.floor(count / 10))} Puluh ${terbilangPositive(count % 10)}`.trim();
  }
  if (count < 200) {
    return `Seratus ${terbilangPositive(count - 100)}`.trim();
  }
  if (count < 1000) {
    return `${terbilangPositive(Math.floor(count / 100))} Ratus ${terbilangPositive(count % 100)}`.trim();
  }
  if (count < 2000) {
    return `Seribu ${terbilangPositive(count - 1000)}`.trim();
  }
  if (count < 1_000_000) {
    return `${terbilangPositive(Math.floor(count / 1000))} Ribu ${terbilangPositive(count % 1000)}`.trim();
  }
  if (count < 1_000_000_000) {
    return `${terbilangPositive(Math.floor(count / 1_000_000))} Juta ${terbilangPositive(count % 1_000_000)}`.trim();
  }
  if (count < 1_000_000_000_000) {
    return `${terbilangPositive(Math.floor(count / 1_000_000_000))} Miliar ${terbilangPositive(count % 1_000_000_000)}`.trim();
  }
  if (count < 1_000_000_000_000_000) {
    return `${terbilangPositive(Math.floor(count / 1_000_000_000_000))} Triliun ${terbilangPositive(count % 1_000_000_000_000)}`.trim();
  }
  return count.toLocaleString("id-ID");
}

export function terbilang(nilai: number): string {
  if (!Number.isFinite(nilai)) return "Nol";
  const rounded = Math.floor(Math.abs(nilai));
  if (rounded === 0) return "Nol";
  const words = terbilangPositive(rounded).replace(/\s+/g, " ").trim();
  return nilai < 0 ? `Minus ${words}` : words;
}

export function formatTerbilang(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "# Nol Rupiah #";
  return `# ${terbilang(amount)} Rupiah #`;
}
