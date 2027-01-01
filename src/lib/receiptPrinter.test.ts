import { describe, it, expect } from "vitest";
import { escapeHtml } from "./receiptPrinter";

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
});
