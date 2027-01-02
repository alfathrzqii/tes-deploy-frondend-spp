import { describe, it, expect } from "vitest";
import { buildOfficialReceiptHtml, escapeHtml } from "./receiptPrinter";

describe("receiptPrinter escapeHtml (Stored DOM XSS defense)", () => {
  it("escapes HTML metacharacters in untrusted student/parent fields", () => {
    const payload = `<img src=x onerror="alert('xss')">&<b>Test</b>`;
    const escaped = escapeHtml(payload);

    expect(escaped).not.toContain("<");
    expect(escaped).not.toContain(">");
    expect(escaped).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;&lt;b&gt;Test&lt;/b&gt;"
    );
  });

  it("handles null, undefined, and numbers safely", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(12345)).toBe("12345");
  });

  it("builds self-contained official receipt HTML without external font imports or inline scripts", () => {
    const html = buildOfficialReceiptHtml({
      receiptNo: "KW-2027-001",
      dateStr: "2 Januari 2027",
      payerName: `<script>alert(1)</script>`,
      studentName: "Ananda",
      studentNis: "SD-001",
      unitAndClass: "Unit SD • Kelas 1 Marwa",
      paymentFor: "SPP Bulanan Januari 2027",
      paymentMethod: "Tunai / Kasir Loket Offline",
      amount: 150000,
    });

    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("KW-2027-001");
  });
});
