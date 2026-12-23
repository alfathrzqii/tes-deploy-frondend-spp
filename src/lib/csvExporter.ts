const FORMULA_TRIGGER_REGEX = /^[\s]*[=+\-@\t\r]/;

/**
 * Formats and sanitizes a single CSV cell against CSV/Excel Formula Injection (CWE-1236).
 * Numeric values remain untouched; string values starting with formula triggers
 * (=, +, -, @, tab, CR) are neutralized with a leading single quote.
 */
export function formatCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }

  if (typeof value === "number") {
    const safeNum = Number.isFinite(value) ? String(value) : "";
    return `"${safeNum}"`;
  }

  let str = String(value);
  if (FORMULA_TRIGGER_REGEX.test(str)) {
    str = `'${str}`;
  }

  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvContent(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const headerLine = headers.map((h) => formatCsvCell(h)).join(",");
  const rowLines = rows.map((row) => row.map((cell) => formatCsvCell(cell)).join(","));
  return "\uFEFF" + [headerLine, ...rowLines].join("\n");
}

/**
 * Triggers a browser CSV file download with UTF-8 BOM, formula sanitization,
 * and automatic Object URL revocation to prevent memory leaks.
 */
export function exportToCsv(
  filename: string,
  headers: readonly string[],
  rows: readonly (readonly unknown[])[]
): void {
  const csvContent = buildCsvContent(headers, rows);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
