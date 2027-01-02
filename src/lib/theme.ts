export type ThemePreference = "light" | "dark";
export type StoredColorScheme = ThemePreference | null;

export const COLOR_SCHEME_STORAGE_KEY = "color-scheme";
export const LEGACY_THEME_STORAGE_KEY = "theme";

export function parseStoredScheme(value: string | null | undefined): StoredColorScheme {
  if (value === "light" || value === "dark") {
    return value;
  }
  return null;
}

export function resolveEffectiveTheme(
  stored: StoredColorScheme,
  systemTheme: ThemePreference
): ThemePreference {
  return stored ?? systemTheme;
}

/**
 * Two-state toggle logic per Modern Web Guidance (dark-mode-toggle):
 * - Target is always the opposite of the currently rendered theme.
 * - If target matches the current OS preference, clear storage (return null)
 *   so the page follows the system default again instead of staying pinned.
 * - Otherwise persist the explicit override ("light" | "dark").
 */
export function computeNextStoredScheme(
  currentEffective: ThemePreference,
  systemTheme: ThemePreference
): StoredColorScheme {
  const target: ThemePreference = currentEffective === "dark" ? "light" : "dark";
  return target === systemTheme ? null : target;
}

export function getMetaColorSchemeContent(stored: StoredColorScheme): "light dark" | "light" | "dark" {
  return stored ?? "light dark";
}

export function getSystemTheme(): ThemePreference {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function readStoredColorScheme(): StoredColorScheme {
  if (typeof window === "undefined") return null;
  try {
    const direct = parseStoredScheme(window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY));
    if (direct) return direct;
    return parseStoredScheme(window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function persistColorScheme(stored: StoredColorScheme): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
    if (stored) {
      window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, stored);
    } else {
      window.localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors (e.g., restricted browsing contexts)
  }
}

export function applyColorSchemeToDocument(
  stored: StoredColorScheme,
  systemTheme: ThemePreference = getSystemTheme()
): ThemePreference {
  const effective = resolveEffectiveTheme(stored, systemTheme);
  if (typeof document !== "undefined") {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta) {
      meta.content = getMetaColorSchemeContent(stored);
    }
    document.documentElement.classList.toggle("dark", effective === "dark");
  }
  return effective;
}
