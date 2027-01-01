export type DatePeriodMode = "day" | "week" | "month" | "custom";

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface ShiftedPeriod extends DateRange {
  anchorDate: string;
}

const YMD_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Returns today's calendar date (YYYY-MM-DD) in Asia/Jakarta (WIB).
 */
export function getWibTodayYmd(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function parseYmdToUtc(ymd: string): Date | null {
  const match = YMD_PATTERN.exec(ymd);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

export function formatUtcToYmd(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysYmd(ymd: string, days: number): string {
  const utc = parseYmdToUtc(ymd);
  if (!utc) return ymd;
  utc.setUTCDate(utc.getUTCDate() + days);
  return formatUtcToYmd(utc);
}

export function diffDaysInclusive(startDate: string, endDate: string): number | null {
  const startUtc = parseYmdToUtc(startDate);
  const endUtc = parseYmdToUtc(endDate);
  if (!startUtc || !endUtc) return null;
  const diff = Math.round((endUtc.getTime() - startUtc.getTime()) / MS_PER_DAY) + 1;
  return diff >= 1 ? diff : null;
}

/**
 * Computes inclusive [startDate, endDate] for day, ISO week (Monday-Sunday), or month.
 */
export function getPeriodRange(
  mode: Exclude<DatePeriodMode, "custom">,
  anchorYmd: string
): DateRange {
  const utc = parseYmdToUtc(anchorYmd) ?? parseYmdToUtc(getWibTodayYmd())!;
  const safeAnchor = formatUtcToYmd(utc);

  if (mode === "day") {
    return { startDate: safeAnchor, endDate: safeAnchor };
  }

  if (mode === "week") {
    const dayOfWeek = utc.getUTCDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const startDate = addDaysYmd(safeAnchor, -daysSinceMonday);
    const endDate = addDaysYmd(startDate, 6);
    return { startDate, endDate };
  }

  const year = utc.getUTCFullYear();
  const month = utc.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(year, month + 1, 0));

  return {
    startDate: formatUtcToYmd(firstDay),
    endDate: formatUtcToYmd(lastDay),
  };
}

/**
 * Shifts the active period backward (-1) or forward (+1) for date-based pagination.
 * Returns null if custom mode does not have a valid bounded [startDate, endDate] range.
 */
export function shiftPeriodRange(
  mode: DatePeriodMode,
  currentRange: DateRange,
  anchorYmd: string,
  direction: -1 | 1
): ShiftedPeriod | null {
  if (mode === "day") {
    const nextAnchor = addDaysYmd(anchorYmd, direction);
    return {
      anchorDate: nextAnchor,
      startDate: nextAnchor,
      endDate: nextAnchor,
    };
  }

  if (mode === "week") {
    const nextAnchor = addDaysYmd(anchorYmd, direction * 7);
    const nextRange = getPeriodRange("week", nextAnchor);
    return {
      anchorDate: nextAnchor,
      ...nextRange,
    };
  }

  if (mode === "month") {
    const utc = parseYmdToUtc(anchorYmd) ?? parseYmdToUtc(getWibTodayYmd())!;
    // Always anchor on day 1 so Jan 31 -> Feb 1 never overflows into March
    const shiftedFirstDay = new Date(
      Date.UTC(utc.getUTCFullYear(), utc.getUTCMonth() + direction, 1)
    );
    const nextAnchor = formatUtcToYmd(shiftedFirstDay);
    const nextRange = getPeriodRange("month", nextAnchor);
    return {
      anchorDate: nextAnchor,
      ...nextRange,
    };
  }

  const spanDays = diffDaysInclusive(currentRange.startDate, currentRange.endDate);
  if (!spanDays) return null;

  const nextStart = addDaysYmd(currentRange.startDate, direction * spanDays);
  const nextEnd = addDaysYmd(currentRange.endDate, direction * spanDays);
  return {
    anchorDate: nextStart,
    startDate: nextStart,
    endDate: nextEnd,
  };
}

export function isCurrentPeriod(
  mode: DatePeriodMode,
  range: DateRange,
  todayYmd: string = getWibTodayYmd()
): boolean {
  if (mode === "custom") return false;
  const current = getPeriodRange(mode, todayYmd);
  return range.startDate === current.startDate && range.endDate === current.endDate;
}

export function formatYmdId(
  ymd: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  }
): string {
  const utc = parseYmdToUtc(ymd);
  if (!utc) return ymd;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    ...options,
  }).format(utc);
}

export function formatPeriodHeading(
  mode: DatePeriodMode,
  range: DateRange
): { title: string; subtitle: string; badge: string } {
  if (mode === "day" && range.startDate) {
    return {
      badge: "Harian",
      title: formatYmdId(range.startDate, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      subtitle: "Transaksi 1 hari (WIB)",
    };
  }

  if (mode === "week" && range.startDate && range.endDate) {
    return {
      badge: "Mingguan",
      title: `${formatYmdId(range.startDate)} – ${formatYmdId(range.endDate)}`,
      subtitle: "Senin s.d. Minggu (7 hari)",
    };
  }

  if (mode === "month" && range.startDate && range.endDate) {
    return {
      badge: "Bulanan",
      title: formatYmdId(range.startDate, { month: "long", year: "numeric" }),
      subtitle: `${formatYmdId(range.startDate)} – ${formatYmdId(range.endDate)}`,
    };
  }

  if (range.startDate && range.endDate) {
    const spanDays = diffDaysInclusive(range.startDate, range.endDate);
    return {
      badge: "Kustom",
      title: `${formatYmdId(range.startDate)} – ${formatYmdId(range.endDate)}`,
      subtitle: spanDays ? `Rentang ${spanDays} hari` : "Rentang kustom",
    };
  }

  if (range.startDate) {
    return {
      badge: "Kustom",
      title: `Mulai ${formatYmdId(range.startDate)}`,
      subtitle: "Hingga transaksi terbaru",
    };
  }

  if (range.endDate) {
    return {
      badge: "Kustom",
      title: `Hingga ${formatYmdId(range.endDate)}`,
      subtitle: "Dari awal pencatatan",
    };
  }

  return {
    badge: "Semua Tanggal",
    title: "Seluruh Riwayat Transaksi",
    subtitle: "Tanpa batas rentang tanggal",
  };
}

export function getPaginationLabels(mode: DatePeriodMode): {
  prev: string;
  next: string;
  jumpToday: string;
} {
  if (mode === "day") {
    return {
      prev: "Hari Sebelumnya",
      next: "Hari Berikutnya",
      jumpToday: "Ke Hari Ini",
    };
  }
  if (mode === "week") {
    return {
      prev: "Minggu Sebelumnya",
      next: "Minggu Berikutnya",
      jumpToday: "Ke Minggu Ini",
    };
  }
  if (mode === "month") {
    return {
      prev: "Bulan Sebelumnya",
      next: "Bulan Berikutnya",
      jumpToday: "Ke Bulan Ini",
    };
  }
  return {
    prev: "Rentang Sebelumnya",
    next: "Rentang Berikutnya",
    jumpToday: "Ke Bulan Ini",
  };
}
