import { describe, it, expect } from "vitest";
import {
  computeNextStoredScheme,
  getMetaColorSchemeContent,
  parseStoredScheme,
  resolveEffectiveTheme,
} from "./theme";

describe("theme color-scheme state machine", () => {
  it("parses valid stored schemes and rejects unknown values", () => {
    expect(parseStoredScheme("light")).toBe("light");
    expect(parseStoredScheme("dark")).toBe("dark");
    expect(parseStoredScheme("light dark")).toBeNull();
    expect(parseStoredScheme(null)).toBeNull();
  });

  it("follows system preference when no explicit override is stored", () => {
    expect(resolveEffectiveTheme(null, "light")).toBe("light");
    expect(resolveEffectiveTheme(null, "dark")).toBe("dark");
    expect(resolveEffectiveTheme("light", "dark")).toBe("light");
    expect(resolveEffectiveTheme("dark", "light")).toBe("dark");
  });

  it("stores override when diverging from OS and clears storage when returning to OS", () => {
    // OS is light, currently light -> toggle to dark (stores "dark")
    expect(computeNextStoredScheme("light", "light")).toBe("dark");
    // OS is light, currently dark -> toggle to light (matches OS -> clears storage)
    expect(computeNextStoredScheme("dark", "light")).toBeNull();

    // OS is dark, currently dark -> toggle to light (stores "light")
    expect(computeNextStoredScheme("dark", "dark")).toBe("light");
    // OS is dark, currently light -> toggle to dark (matches OS -> clears storage)
    expect(computeNextStoredScheme("light", "dark")).toBeNull();
  });

  it("maps stored preference to <meta name='color-scheme'> content values", () => {
    expect(getMetaColorSchemeContent(null)).toBe("light dark");
    expect(getMetaColorSchemeContent("light")).toBe("light");
    expect(getMetaColorSchemeContent("dark")).toBe("dark");
  });
});
