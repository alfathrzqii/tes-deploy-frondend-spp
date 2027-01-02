import { describe, it, expect } from "vitest";
import {
  buildA4FourSlotReceiptHtml,
  buildBatchReceiptHtml,
  buildOfficialReceiptHtml,
  escapeHtml,
} from "./receiptPrinter";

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

  it("builds 4-slot A4 receipt HTML with escaped values and 3 empty slots for 1 item", () => {
    const html = buildA4FourSlotReceiptHtml("Kwitansi A4 - Ananda", [
      {
        receiptNo: "KW-10-SD-001",
        dateStr: "2 Januari 2027",
        isPaid: true,
        parentName: "Bpk. <Test>",
        studentName: "Ananda",
        studentNumber: "SD-001",
        className: "1 Marwa",
        unitName: "SD",
        periodDesc: "SPP Bulanan - Bulan Januari 2027",
        paymentMethodLabel: "TUNAI LOKET",
        amount: 200000,
        cashierName: "Admin Kasir",
      },
    ]);

    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("<script");
    expect(html).toContain("KW-10-SD-001");
    expect(html).toContain("Bpk. &lt;Test&gt;");
    expect((html.match(/class="empty-slot-text"/g) || []).length).toBe(3);
  });

  it("builds batch receipt HTML without external fonts or inline scripts", () => {
    const html = buildBatchReceiptHtml({
      receiptNo: "KW-BATCH-001",
      dateStr: "2 Januari 2027",
      payerName: "Ibu Ani",
      studentName: "Budi",
      studentNis: "SD-002",
      unitAndClass: "Unit SD • Kelas 2 Shafa",
      paymentMethod: "Transfer Manual (BSI)",
      items: [
        { name: "SPP Januari 2027", amount: 150000 },
        { name: "SPP Februari 2027", amount: 150000 },
      ],
      totalAmount: 300000,
    });

    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("<script");
    expect(html).toContain("KW-BATCH-001");
    expect(html).toContain("SPP Januari 2027");
    expect(html).toContain("SPP Februari 2027");
  });
});
