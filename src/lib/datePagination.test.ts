import { describe, it, expect } from "vitest";
import {
  getWibTodayYmd,
  getPeriodRange,
  shiftPeriodRange,
  isCurrentPeriod,
  formatPeriodHeading,
  getPaginationLabels,
  diffDaysInclusive,
} from "./datePagination";

describe("datePagination (WIB Asia/Jakarta)", () => {
  it("computes WIB calendar day accurately across UTC midnight boundary", () => {
    // 2026-07-15 16:59:00 UTC === 2026-07-15 23:59:00 WIB
    expect(getWibTodayYmd(new Date("2026-07-15T16:59:00Z"))).toBe("2026-07-15");
    // 2026-07-15 17:01:00 UTC === 2026-07-16 00:01:00 WIB
    expect(getWibTodayYmd(new Date("2026-07-15T17:01:00Z"))).toBe("2026-07-16");
  });

  it("computes day, ISO week (Monday-Sunday), and month ranges accurately", () => {
    expect(getPeriodRange("day", "2027-01-15")).toEqual({
      startDate: "2027-01-15",
      endDate: "2027-01-15",
    });

    // Sunday 2027-01-03 belongs to ISO week Mon 2026-12-28 .. Sun 2027-01-03
    expect(getPeriodRange("week", "2027-01-03")).toEqual({
      startDate: "2026-12-28",
      endDate: "2027-01-03",
    });

    // Leap year February 2024
    expect(getPeriodRange("month", "2024-02-10")).toEqual({
      startDate: "2024-02-01",
      endDate: "2024-02-29",
    });
  });

  it("shifts month without day-31 overflow and shifts bounded custom ranges by equal span", () => {
    // Shifting from Jan 31 +1 month -> Feb 2024 (29 days), NOT March!
    expect(
      shiftPeriodRange("month", { startDate: "2024-01-01", endDate: "2024-01-31" }, "2024-01-31", 1)
    ).toEqual({
      anchorDate: "2024-02-01",
      startDate: "2024-02-01",
      endDate: "2024-02-29",
    });

    // Bounded custom 10-day range shifts backward by 10 days
    expect(
      shiftPeriodRange("custom", { startDate: "2027-01-01", endDate: "2027-01-10" }, "2027-01-01", -1)
    ).toEqual({
      anchorDate: "2026-12-22",
      startDate: "2026-12-22",
      endDate: "2026-12-31",
    });

    // Open-ended custom range returns null (disables pagination buttons)
    expect(
      shiftPeriodRange("custom", { startDate: "2027-01-01", endDate: "" }, "2027-01-01", 1)
    ).toBeNull();
  });

  it("detects current period and builds Indonesian headings and pagination labels", () => {
    expect(
      isCurrentPeriod("month", { startDate: "2027-01-01", endDate: "2027-01-31" }, "2027-01-18")
    ).toBe(true);
    expect(
      isCurrentPeriod("month", { startDate: "2026-12-01", endDate: "2026-12-31" }, "2027-01-18")
    ).toBe(false);
    expect(
      isCurrentPeriod("custom", { startDate: "2027-01-01", endDate: "2027-01-31" }, "2027-01-18")
    ).toBe(false);

    expect(formatPeriodHeading("month", { startDate: "2027-01-01", endDate: "2027-01-31" }).badge).toBe(
      "Bulanan"
    );
    expect(formatPeriodHeading("custom", { startDate: "", endDate: "" }).badge).toBe(
      "Semua Tanggal"
    );
    expect(getPaginationLabels("week").jumpToday).toBe("Ke Minggu Ini");
    expect(diffDaysInclusive("2027-01-01", "2027-01-10")).toBe(10);
    expect(diffDaysInclusive("2027-01-10", "2027-01-01")).toBeNull();
  });
});
