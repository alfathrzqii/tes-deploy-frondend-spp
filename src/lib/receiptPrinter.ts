/**
 * Helper cetak kuitansi resmi SIKUAT untuk Wali Murid & Kasir
 */
import { formatRupiah, formatTerbilang, terbilang } from "@/lib/formatters";

export { formatRupiah, formatTerbilang };

export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const PRINT_IFRAME_ID = "sikuat-print-frame";

/**
 * Prints a self-contained HTML document via a hidden same-origin `<iframe srcdoc>`.
 *
 * Benefits over `window.open("", "_blank")`:
 * - Immune to browser pop-up blockers on desktop and mobile.
 * - Avoids deprecated `document.write()`, inline `<script>`, and background-tab
 *   `requestAnimationFrame` throttling.
 * - Falls back to opening a Blob URL in a new tab if iframe printing fails.
 */
function printHtmlDocument(htmlDocument: string, documentTitle?: string): void {
  if (typeof document === "undefined") return;

  document.getElementById(PRINT_IFRAME_ID)?.remove();

  const iframe = document.createElement("iframe");
  iframe.id = PRINT_IFRAME_ID;
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  // Keep off-screen with real A4 dimensions (avoid `display: none`, which breaks Safari/Firefox print layout)
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "0";
  iframe.style.width = "210mm";
  iframe.style.height = "297mm";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  const previousTitle = document.title;
  let cleanedUp = false;
  let printed = false;
  let fallbackTimer: number | undefined;

  const restoreTitle = () => {
    if (documentTitle && document.title === documentTitle) {
      document.title = previousTitle;
    }
  };

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer !== undefined) {
      window.clearTimeout(fallbackTimer);
    }
    window.removeEventListener("afterprint", cleanup);
    window.removeEventListener("focus", restoreTitle);
    restoreTitle();
    iframe.remove();
  };

  const fallbackOpenBlob = () => {
    cleanup();
    const blob = new Blob([htmlDocument], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    if (!win) {
      window.alert(
        "Browser memblokir jendela cetak. Izinkan pop-up untuk situs ini atau coba lagi."
      );
    }
  };

  iframe.addEventListener(
    "load",
    () => {
      if (printed) return;
      printed = true;

      const win = iframe.contentWindow;
      if (!win) {
        fallbackOpenBlob();
        return;
      }

      if (documentTitle) {
        document.title = documentTitle;
      }

      win.addEventListener("afterprint", cleanup, { once: true });
      window.addEventListener("afterprint", cleanup, { once: true });
      window.addEventListener("focus", restoreTitle, { once: true });
      fallbackTimer = window.setTimeout(cleanup, 60_000);

      try {
        win.focus();
        win.print();
      } catch {
        fallbackOpenBlob();
      }
    },
    { once: true }
  );

  iframe.srcdoc = htmlDocument;
  document.body.appendChild(iframe);
}

export interface A4ReceiptSlotItem {
  receiptNo: string;
  dateStr: string;
  isPaid: boolean;
  parentName: string;
  parentSignName?: string;
  studentName: string;
  studentNumber: string;
  className: string;
  unitName: string;
  periodDesc: string;
  paymentMethodLabel: string;
  amount: number;
  cashierName: string;
}

export function buildA4FourSlotReceiptHtml(
  documentTitle: string,
  items: A4ReceiptSlotItem[]
): string {
  const selectedFour = items.slice(0, 4);
  const slotsHtml = Array.from({ length: 4 })
    .map((_, slotIdx) => {
      const slot = selectedFour[slotIdx];
      if (!slot) {
        return `
          <div class="receipt-slot empty-slot">
            <div class="empty-slot-text">
              <span>Potongan Kertas A4 (Kosong)</span>
            </div>
          </div>
        `;
      }

      const itemAmountText = escapeHtml(formatRupiah(slot.amount));
      const itemTerbilang = escapeHtml(`${terbilang(slot.amount)} Rupiah`);
      const safeReceiptNo = escapeHtml(slot.receiptNo);
      const safeDateStr = escapeHtml(slot.dateStr);
      const safeParentName = escapeHtml(slot.parentName);
      const safeParentSignName = escapeHtml(slot.parentSignName || slot.parentName);
      const safeStudentName = escapeHtml(slot.studentName);
      const safeStudentNumber = escapeHtml(slot.studentNumber);
      const safeClassName = escapeHtml(slot.className);
      const safeUnitName = escapeHtml(slot.unitName);
      const safePeriodDesc = escapeHtml(slot.periodDesc);
      const safeMethod = escapeHtml(slot.paymentMethodLabel);
      const safeCashierName = escapeHtml(slot.cashierName);

      return `
        <div class="receipt-slot">
          <div class="stamp">${slot.isPaid ? "LUNAS" : "BELUM LUNAS"}</div>
          <div class="header">
            <div>
              <div class="school-title">Yayasan Al Uswah Terpadu</div>
              <div class="school-sub">SIKUAT Keuangan Sekolah</div>
            </div>
            <div style="text-align: right;">
              <div class="kw-no">${safeReceiptNo}</div>
              <div class="kw-date">${safeDateStr}</div>
            </div>
          </div>

          <div class="title-banner">KWITANSI PEMBAYARAN</div>

          <div class="row-data">
            <div class="label">Telah Diterima Dari</div>
            <div class="value" style="font-weight: 700;">${safeParentName} (Wali ${safeStudentName})</div>
          </div>

          <div class="row-data">
            <div class="label">Nama Siswa / NIS</div>
            <div class="value" style="font-weight: 600;">${safeStudentName} (NIS: ${safeStudentNumber})</div>
          </div>

          <div class="row-data">
            <div class="label">Kelas / Unit</div>
            <div class="value">Kelas ${safeClassName} / Unit ${safeUnitName}</div>
          </div>

          <div class="row-data">
            <div class="label">Untuk Pembayaran</div>
            <div class="value" style="font-weight: 600;">${safePeriodDesc}</div>
          </div>

          <div class="row-data">
            <div class="label">Metode Pembayaran</div>
            <div class="value">
              <span class="badge-method">${safeMethod}</span>
            </div>
          </div>

          <div class="row-data">
            <div class="label">Jumlah Uang</div>
            <div class="value" style="font-size: 11px; font-weight: 800; color: #1e3a8a;">${itemAmountText}</div>
          </div>

          <div class="terbilang-box">
            Terbilang: ${itemTerbilang}
          </div>

          <div class="footer-receipt">
            <div class="signature">
              <div class="sig-title">Pembayar</div>
              <div class="sig-name">${safeParentSignName}</div>
            </div>
            <div class="signature">
              <div class="sig-title">Petugas Kasir</div>
              <div class="sig-name">${safeCashierName}</div>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
    <html lang="id">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(documentTitle)}</title>
        <style>
          @page { size: A4 portrait; margin: 3mm; }
          * { box-sizing: border-box; }
          html, body {
            height: 100%;
            margin: 0;
            padding: 0;
            overflow: hidden;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            color: #0f172a;
            background: #fff;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .a4-grid {
            width: 200mm;
            height: 280mm;
            max-height: 280mm;
            display: grid;
            grid-template-columns: 1fr 1fr;
            grid-template-rows: 1fr 1fr;
            gap: 4mm;
            margin: 0 auto;
            page-break-after: avoid;
            page-break-inside: avoid;
          }
          .receipt-slot {
            border: 1px dashed #64748b;
            border-radius: 6px;
            padding: 6px 8px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            position: relative;
            background: #ffffff;
            height: 136mm;
            max-height: 136mm;
            overflow: hidden;
          }
          .empty-slot {
            border: 1px dashed #cbd5e1;
            background: #fafafa;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .empty-slot-text {
            font-size: 9px;
            font-weight: 600;
            color: #94a3b8;
            text-transform: uppercase;
            letter-spacing: 1px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 1.5px solid #cbd5e1;
            padding-bottom: 4px;
            margin-bottom: 4px;
          }
          .school-title {
            font-size: 10px;
            font-weight: 850;
            text-transform: uppercase;
            color: #0f172a;
            line-height: 1.2;
          }
          .school-sub {
            font-size: 7.5px;
            color: #64748b;
            margin-top: 1px;
          }
          .kw-no {
            font-size: 8px;
            font-weight: 700;
            color: #0f172a;
            text-align: right;
          }
          .kw-date {
            font-size: 7.5px;
            color: #64748b;
            text-align: right;
          }
          .title-banner {
            text-align: center;
            font-size: 10px;
            font-weight: 850;
            color: #1e3a8a;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin: 2px 0 6px 0;
          }
          .row-data {
            display: flex;
            margin-bottom: 4px;
            font-size: 8.5px;
            line-height: 1.3;
          }
          .label {
            width: 95px;
            font-weight: 600;
            color: #475569;
            flex-shrink: 0;
          }
          .value {
            flex: 1;
            border-bottom: 1px dashed #cbd5e1;
            padding-bottom: 1px;
            color: #0f172a;
          }
          .terbilang-box {
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 3px 6px;
            border-radius: 4px;
            font-style: italic;
            font-weight: 600;
            font-size: 7.5px;
            color: #334155;
            margin: 2px 0;
          }
          .badge-method {
            display: inline-block;
            background: #e0f2fe;
            color: #0369a1;
            border: 1px solid #bae6fd;
            padding: 1px 4px;
            font-weight: 700;
            font-size: 7.5px;
            border-radius: 3px;
            text-transform: uppercase;
          }
          .stamp {
            position: absolute;
            bottom: 40px;
            right: 12px;
            transform: rotate(-6deg);
            border: 2px solid #10b981;
            color: #10b981;
            font-size: 8.5px;
            font-weight: 900;
            padding: 2px 6px;
            text-transform: uppercase;
            border-radius: 4px;
            letter-spacing: 1px;
            opacity: 0.85;
          }
          .footer-receipt {
            display: flex;
            justify-content: space-between;
            margin-top: 6px;
            padding-top: 2px;
          }
          .signature {
            text-align: center;
            width: 80px;
          }
          .sig-title {
            font-size: 7.5px;
            color: #64748b;
            margin-bottom: 20px;
          }
          .sig-name {
            font-weight: 700;
            border-top: 1px solid #94a3b8;
            padding-top: 2px;
            font-size: 7.5px;
            color: #0f172a;
          }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="a4-grid">
          ${slotsHtml}
        </div>
      </body>
    </html>`;
}

export function printA4FourSlotReceipt(
  documentTitle: string,
  items: A4ReceiptSlotItem[]
): void {
  printHtmlDocument(buildA4FourSlotReceiptHtml(documentTitle, items), documentTitle);
}

export interface SingleReceiptParams {
  receiptNo: string;
  dateStr?: string;
  payerName: string;
  studentName: string;
  studentNis: string;
  unitAndClass: string;
  paymentFor: string;
  paymentMethod: string;
  amount: number;
}

export interface BatchReceiptParams {
  receiptNo: string;
  dateStr?: string;
  payerName: string;
  studentName: string;
  studentNis: string;
  unitAndClass: string;
  paymentMethod: string;
  items: { name: string; amount: number }[];
  totalAmount: number;
}

const COMMON_PRINT_CSS = `
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #0f172a;
    background: #fff;
    padding: 0;
    margin: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .receipt-container {
    max-width: 680px;
    margin: 0 auto;
    border: 2px solid #0f172a;
    border-radius: 12px;
    padding: 24px;
    background: #ffffff;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 2.5px solid #0f172a;
    padding-bottom: 12px;
    margin-bottom: 12px;
  }
  .org-title {
    font-size: 16px;
    font-weight: 900;
    text-transform: uppercase;
    color: #0f172a;
    letter-spacing: -0.3px;
    line-height: 1.2;
  }
  .system-title {
    font-size: 11px;
    font-weight: 800;
    color: #b45309;
    margin-top: 2px;
  }
  .address {
    font-size: 9px;
    color: #64748b;
    margin-top: 2px;
  }
  .header-badge-box {
    text-align: right;
  }
  .badge-lunas {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 900;
    letter-spacing: 1px;
    text-transform: uppercase;
    background: #ecfdf5;
    color: #047857;
    border: 1.5px solid #10b981;
  }
  .kw-number {
    font-family: monospace;
    font-size: 11px;
    font-weight: 700;
    color: #334155;
    margin-top: 4px;
  }
  .kw-date {
    font-size: 9.5px;
    color: #64748b;
    margin-top: 2px;
  }
  .doc-title-wrap {
    text-align: center;
    margin: 12px 0 16px 0;
  }
  .doc-title {
    font-size: 13px;
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 1.5px;
    color: #0f172a;
    display: inline-block;
    border-bottom: 2px solid #4f46e5;
    padding-bottom: 2px;
  }
  .data-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    overflow: hidden;
  }
  .data-table tr {
    border-bottom: 1px dashed #e2e8f0;
  }
  .data-table tr:last-child {
    border-bottom: none;
  }
  .data-table td {
    padding: 7px 12px;
    font-size: 11px;
    line-height: 1.4;
  }
  .label-col {
    width: 160px;
    font-weight: 600;
    color: #475569;
  }
  .colon-col {
    width: 12px;
    color: #94a3b8;
    text-align: center;
  }
  .val-col {
    font-weight: 700;
    color: #0f172a;
  }
  .highlight-val {
    color: #047857;
  }
  .items-list-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 4px;
  }
  .items-list-table th {
    background: #e2e8f0;
    padding: 5px 8px;
    font-size: 10px;
    font-weight: 700;
    text-align: left;
    color: #334155;
  }
  .items-list-table td {
    padding: 6px 8px;
    font-size: 10.5px;
    border-bottom: 1px solid #e2e8f0;
  }
  .terbilang-box {
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 10.5px;
    font-weight: 700;
    font-style: italic;
    color: #92400e;
    margin-bottom: 14px;
  }
  .amount-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: linear-gradient(135deg, #064e3b 0%, #047857 100%);
    color: #ffffff;
    padding: 12px 16px;
    border-radius: 8px;
    margin-bottom: 18px;
  }
  .amount-desc {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    opacity: 0.9;
  }
  .amount-method {
    font-size: 11px;
    font-weight: 600;
    margin-top: 2px;
    color: #a7f3d0;
  }
  .amount-value {
    font-family: monospace;
    font-size: 20px;
    font-weight: 900;
    color: #ffffff;
    letter-spacing: -0.5px;
  }
  .footer-signatures {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    padding-top: 10px;
    border-top: 1px solid #cbd5e1;
    margin-top: 10px;
  }
  .notice-text {
    font-size: 9px;
    color: #64748b;
    max-width: 320px;
    line-height: 1.4;
  }
  .signature-block {
    text-align: center;
    width: 180px;
  }
  .sig-role {
    font-size: 9.5px;
    color: #64748b;
    margin-bottom: 42px;
  }
  .sig-name {
    font-size: 10.5px;
    font-weight: 800;
    color: #0f172a;
    border-top: 1px solid #0f172a;
    padding-top: 4px;
  }
  @media print {
    body { background: #fff; }
    .receipt-container {
      box-shadow: none;
      border: 1.5px solid #000;
      max-width: 100%;
    }
  }
`;

export function buildOfficialReceiptHtml(params: SingleReceiptParams): string {
  const dateNow = params.dateStr || new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }) + " WIB";

  const terbilangStr = escapeHtml(formatTerbilang(params.amount));
  const amountStr = escapeHtml(formatRupiah(params.amount));
  const safeStudentName = escapeHtml(params.studentName);
  const safeReceiptNo = escapeHtml(params.receiptNo);
  const safeDateNow = escapeHtml(dateNow);
  const safePayerName = escapeHtml(params.payerName || "Wali Murid");
  const safeStudentNis = escapeHtml(params.studentNis);
  const safeUnitAndClass = escapeHtml(params.unitAndClass);
  const safePaymentFor = escapeHtml(params.paymentFor);
  const safePaymentMethod = escapeHtml(params.paymentMethod);

  return `<!DOCTYPE html>
    <html lang="id">
      <head>
        <meta charset="UTF-8" />
        <title>Kwitansi Pembayaran Resmi - ${safeStudentName} (${safeReceiptNo})</title>
        <style>${COMMON_PRINT_CSS}</style>
      </head>
      <body>
        <div class="receipt-container">
          <!-- Kop Surat -->
          <div class="header">
            <div>
              <div class="org-title">Yayasan Al Uswah Terpadu</div>
              <div class="system-title">SISTEM INFORMASI KEUANGAN AL USWAH TERPADU (SIKUAT)</div>
              <div class="address">Jl. Al Uswah Terpadu • Telp: (031) 8900-123 • Email: sikuat@aluswah.sch.id</div>
            </div>
            <div class="header-badge-box">
              <div class="badge-lunas">LUNAS / SAH</div>
              <div class="kw-number">No: ${safeReceiptNo}</div>
              <div class="kw-date">${safeDateNow}</div>
            </div>
          </div>

          <!-- Judul Dokumen -->
          <div class="doc-title-wrap">
            <span class="doc-title">KUITANSI BUKTI PEMBAYARAN RESMI</span>
          </div>

          <!-- Rincian Data -->
          <table class="data-table">
            <tr>
              <td class="label-col">Telah Diterima Dari</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safePayerName}</td>
            </tr>
            <tr>
              <td class="label-col">Nama Siswa / NIS</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safeStudentName} <span style="color:#6366f1;">(${safeStudentNis})</span></td>
            </tr>
            <tr>
              <td class="label-col">Unit Sekolah & Kelas</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safeUnitAndClass}</td>
            </tr>
            <tr>
              <td class="label-col">Guna Pembayaran</td>
              <td class="colon-col">:</td>
              <td class="val-col highlight-val">${safePaymentFor}</td>
            </tr>
            <tr>
              <td class="label-col">Metode Pembayaran</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safePaymentMethod}</td>
            </tr>
          </table>

          <!-- Terbilang -->
          <div class="terbilang-box">
            Terbilang: ${terbilangStr}
          </div>

          <!-- Banner Jumlah Pembayaran -->
          <div class="amount-banner">
            <div>
              <div class="amount-desc">Jumlah Nominal Diterima Lunas</div>
              <div class="amount-method">Metode: ${safePaymentMethod}</div>
            </div>
            <div class="amount-value">${amountStr}</div>
          </div>

          <!-- Tanda Tangan & Keterangan -->
          <div class="footer-signatures">
            <div class="notice-text">
              <strong style="color: #0f172a;">Catatan Bukti Pembayaran:</strong><br/>
              • Simpan dokumen kuitansi ini atau screenshot halaman sebagai bukti pembayaran resmi.<br/>
              • Dokumen ini sah dan diterbitkan secara digital oleh Sistem Keuangan SIKUAT Al Uswah Terpadu.
            </div>
            <div class="signature-block">
              <div class="sig-role">Pengesahan Kasir Keuangan</div>
              <div class="sig-name">Yayasan Al Uswah Terpadu</div>
            </div>
          </div>
        </div>
      </body>
    </html>`;
}

export function printOfficialReceipt(params: SingleReceiptParams): void {
  const title = `Kwitansi Pembayaran Resmi - ${params.studentName} (${params.receiptNo})`;
  printHtmlDocument(buildOfficialReceiptHtml(params), title);
}

export function buildBatchReceiptHtml(params: BatchReceiptParams): string {
  const dateNow = params.dateStr || new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }) + " WIB";

  const terbilangStr = escapeHtml(formatTerbilang(params.totalAmount));
  const amountStr = escapeHtml(formatRupiah(params.totalAmount));
  const safeStudentName = escapeHtml(params.studentName);
  const safeReceiptNo = escapeHtml(params.receiptNo);
  const safeDateNow = escapeHtml(dateNow);
  const safePayerName = escapeHtml(params.payerName || "Wali Murid");
  const safeStudentNis = escapeHtml(params.studentNis);
  const safeUnitAndClass = escapeHtml(params.unitAndClass);
  const safePaymentMethod = escapeHtml(params.paymentMethod);

  const itemsRows = params.items
    .map(
      (item, idx) => `
      <tr>
        <td style="width: 30px; text-align: center;">${idx + 1}</td>
        <td><strong>${escapeHtml(item.name)}</strong></td>
        <td style="text-align: right; font-family: monospace; font-weight: 700;">${escapeHtml(formatRupiah(item.amount))}</td>
      </tr>
    `
    )
    .join("");

  return `<!DOCTYPE html>
    <html lang="id">
      <head>
        <meta charset="UTF-8" />
        <title>Kwitansi Pembayaran Resmi - ${safeStudentName} (${safeReceiptNo})</title>
        <style>${COMMON_PRINT_CSS}</style>
      </head>
      <body>
        <div class="receipt-container">
          <!-- Kop Surat -->
          <div class="header">
            <div>
              <div class="org-title">Yayasan Al Uswah Terpadu</div>
              <div class="system-title">SISTEM INFORMASI KEUANGAN AL USWAH TERPADU (SIKUAT)</div>
              <div class="address">Jl. Al Uswah Terpadu • Telp: (031) 8900-123 • Email: sikuat@aluswah.sch.id</div>
            </div>
            <div class="header-badge-box">
              <div class="badge-lunas">LUNAS / SAH</div>
              <div class="kw-number">No: ${safeReceiptNo}</div>
              <div class="kw-date">${safeDateNow}</div>
            </div>
          </div>

          <!-- Judul Dokumen -->
          <div class="doc-title-wrap">
            <span class="doc-title">KUITANSI BUKTI PEMBAYARAN RESMI</span>
          </div>

          <!-- Rincian Data Siswa -->
          <table class="data-table" style="margin-bottom: 10px;">
            <tr>
              <td class="label-col">Telah Diterima Dari</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safePayerName}</td>
            </tr>
            <tr>
              <td class="label-col">Nama Siswa / NIS</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safeStudentName} <span style="color:#6366f1;">(${safeStudentNis})</span></td>
            </tr>
            <tr>
              <td class="label-col">Unit Sekolah & Kelas</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safeUnitAndClass}</td>
            </tr>
            <tr>
              <td class="label-col">Metode Pembayaran</td>
              <td class="colon-col">:</td>
              <td class="val-col">${safePaymentMethod}</td>
            </tr>
          </table>

          <!-- Tabel Rincian Item Tagihan -->
          <div style="margin-bottom: 12px;">
            <div style="font-size: 10.5px; font-weight: 700; color: #475569; margin-bottom: 4px; text-transform: uppercase;">
              Rincian Item Pembayaran:
            </div>
            <table class="items-list-table">
              <thead>
                <tr>
                  <th style="width: 30px; text-align: center;">No</th>
                  <th>Uraian Pembayaran</th>
                  <th style="text-align: right; width: 140px;">Jumlah Nominal</th>
                </tr>
              </thead>
              <tbody>
                ${itemsRows}
              </tbody>
            </table>
          </div>

          <!-- Terbilang -->
          <div class="terbilang-box">
            Terbilang: ${terbilangStr}
          </div>

          <!-- Banner Total Pembayaran -->
          <div class="amount-banner">
            <div>
              <div class="amount-desc">Total Nominal Diterima Lunas</div>
              <div class="amount-method">Metode: ${safePaymentMethod}</div>
            </div>
            <div class="amount-value">${amountStr}</div>
          </div>

          <!-- Tanda Tangan & Keterangan -->
          <div class="footer-signatures">
            <div class="notice-text">
              <strong style="color: #0f172a;">Catatan Bukti Pembayaran:</strong><br/>
              • Simpan dokumen kuitansi ini atau screenshot halaman sebagai bukti pembayaran resmi.<br/>
              • Dokumen ini sah dan diterbitkan secara digital oleh Sistem Keuangan SIKUAT Al Uswah Terpadu.
            </div>
            <div class="signature-block">
              <div class="sig-role">Pengesahan Kasir Keuangan</div>
              <div class="sig-name">Yayasan Al Uswah Terpadu</div>
            </div>
          </div>
        </div>
      </body>
    </html>`;
}

export function printBatchReceipt(params: BatchReceiptParams): void {
  const title = `Kwitansi Pembayaran Resmi - ${params.studentName} (${params.receiptNo})`;
  printHtmlDocument(buildBatchReceiptHtml(params), title);
}
