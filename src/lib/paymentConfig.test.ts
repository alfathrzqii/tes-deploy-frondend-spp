import { describe, it, expect } from "vitest";
import { buildAdminWhatsAppUrl, MANUAL_TRANSFER_CONFIG } from "./paymentConfig";

describe("paymentConfig", () => {
  it("exposes fallback manual transfer config and builds valid encoded wa.me URL", () => {
    expect(MANUAL_TRANSFER_CONFIG.bankShortName).toBeTruthy();
    expect(MANUAL_TRANSFER_CONFIG.accountNumber).toBeTruthy();

    const url = buildAdminWhatsAppUrl("Konfirmasi SPP #123 & Kwitansi");
    expect(url).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(url).toContain(encodeURIComponent("Konfirmasi SPP #123 & Kwitansi"));
  });
});
