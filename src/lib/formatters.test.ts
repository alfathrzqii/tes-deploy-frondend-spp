import { describe, it, expect } from "vitest";
import { MONTHS, getMonthName, formatRupiah, terbilang, formatTerbilang } from "./formatters";

describe("formatters", () => {
  it("lists all 12 Indonesian months and resolves month names", () => {
    expect(MONTHS).toHaveLength(12);
    expect(getMonthName(1)).toBe("Januari");
    expect(getMonthName(7)).toBe("Juli");
    expect(getMonthName(12)).toBe("Desember");
    expect(getMonthName(99)).toBe("99");
  });

  it("formats Rupiah values cleanly including non-finite fallback", () => {
    expect(formatRupiah(175000)).toContain("175.000");
    expect(formatRupiah(0)).toContain("0");
    expect(formatRupiah(Number.NaN)).toContain("0");
  });

  it("converts numbers to Indonesian terbilang including millions, billions, zero, and negatives", () => {
    expect(terbilang(0)).toBe("Nol");
    expect(terbilang(Number.NaN)).toBe("Nol");
    expect(terbilang(175000)).toBe("Seratus Tujuh Puluh Lima Ribu");
    expect(terbilang(1_250_000)).toBe("Satu Juta Dua Ratus Lima Puluh Ribu");
    expect(terbilang(2_500_000_000)).toBe("Dua Miliar Lima Ratus Juta");
    expect(terbilang(-50000)).toBe("Minus Lima Puluh Ribu");

    expect(formatTerbilang(200000)).toBe("# Dua Ratus Ribu Rupiah #");
    expect(formatTerbilang(0)).toBe("# Nol Rupiah #");
  });
});
