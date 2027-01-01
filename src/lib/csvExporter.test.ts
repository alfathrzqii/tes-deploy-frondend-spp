import { describe, it, expect } from "vitest";
import { formatCsvCell, buildCsvContent } from "./csvExporter";

describe("csvExporter (CWE-1236 formula injection defense)", () => {
  it("neutralizes spreadsheet formula triggers (=, +, -, @, tab, CR) with leading single quote", () => {
    expect(formatCsvCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(formatCsvCell("+1+1")).toBe(`"'+1+1"`);
    expect(formatCsvCell("-2+3")).toBe(`"'-2+3"`);
    expect(formatCsvCell("@SUM(A1:A5)")).toBe(`"'@SUM(A1:A5)"`);
    expect(formatCsvCell("  =HYPERLINK(\"http://evil\")")).toBe(`"'  =HYPERLINK(""http://evil"")"`);
  });

  it("keeps numeric values unprefixed, handles null/undefined, and escapes embedded quotes", () => {
    expect(formatCsvCell(175000)).toBe('"175000"');
    expect(formatCsvCell(-50000)).toBe('"-50000"');
    expect(formatCsvCell(null)).toBe('""');
    expect(formatCsvCell(undefined)).toBe('""');
    expect(formatCsvCell('Ahmad "Budi"')).toBe('"Ahmad ""Budi"""');
  });

  it("prepends UTF-8 BOM and joins headers and rows safely", () => {
    const csv = buildCsvContent(["Nama", "Nominal"], [["=HYPERLINK()", 200000]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toBe('\uFEFF"Nama","Nominal"\n"\'=HYPERLINK()","200000"');
  });
});
