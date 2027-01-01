import { describe, it, expect } from "vitest";
import { generateQrMatrix, generateQrSvgDataUrl } from "./qrCodeGenerator";

describe("qrCodeGenerator (local ISO/IEC 18004 QR)", () => {
  it("generates a valid square QR matrix with finder patterns for QRIS/URL payload", () => {
    const qrisSample = "00020101021226580014ID.CO.QRIS.WWW01189360091430000000005204549953033605802ID";
    const matrix = generateQrMatrix(qrisSample);

    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);

    // Top-left 7x7 finder pattern outer border must be dark (true)
    for (let i = 0; i < 7; i++) {
      expect(matrix[0][i]).toBe(true);
      expect(matrix[6][i]).toBe(true);
      expect(matrix[i][0]).toBe(true);
      expect(matrix[i][6]).toBe(true);
    }
  });

  it("generates self-contained SVG data URL with zero external HTTP dependencies", () => {
    const dataUrl = generateQrSvgDataUrl("https://spp.aluswah.sch.id/invoice/123");
    expect(dataUrl.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
    expect(decodeURIComponent(dataUrl)).toContain("<svg");
    expect(decodeURIComponent(dataUrl)).not.toContain("qrserver");
  });
});
