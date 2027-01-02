import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";
import {
  COLOR_SCHEME_STORAGE_KEY,
  LEGACY_THEME_STORAGE_KEY,
  applyColorSchemeToDocument,
  computeNextStoredScheme,
  getSystemTheme,
  persistColorScheme,
  readStoredColorScheme,
  type StoredColorScheme,
  type ThemePreference,
} from "@/lib/theme";

export default function ThemeToggle() {
  const [storedScheme, setStoredScheme] = useState<StoredColorScheme>(() =>
    readStoredColorScheme()
  );
  const [systemTheme, setSystemTheme] = useState<ThemePreference>(() => getSystemTheme());

  const effectiveTheme: ThemePreference = storedScheme ?? systemTheme;

  useEffect(() => {
    applyColorSchemeToDocument(storedScheme, systemTheme);
  }, [storedScheme, systemTheme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleSystemChange = (event: MediaQueryListEvent) => {
      const nextSystem: ThemePreference = event.matches ? "dark" : "light";
      setSystemTheme(nextSystem);
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key === COLOR_SCHEME_STORAGE_KEY ||
        event.key === LEGACY_THEME_STORAGE_KEY ||
        event.key === null
      ) {
        setStoredScheme(readStoredColorScheme());
      }
    };

    mediaQuery.addEventListener("change", handleSystemChange);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      mediaQuery.removeEventListener("change", handleSystemChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const toggleTheme = () => {
    const currentSystem = getSystemTheme();
    const nextStored = computeNextStoredScheme(effectiveTheme, currentSystem);
    setSystemTheme(currentSystem);
    setStoredScheme(nextStored);
    persistColorScheme(nextStored);
    applyColorSchemeToDocument(nextStored, currentSystem);
  };

  const nextLabel =
    effectiveTheme === "light" ? "Beralih ke mode gelap" : "Beralih ke mode terang";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="min-w-10 min-h-10 p-2.5 rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-slate-800/80 text-slate-400 hover:text-white transition-colors cursor-pointer shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 flex items-center justify-center dark:border-slate-800 dark:bg-slate-900/60 dark:hover:bg-slate-800/80 light:border-slate-300 light:bg-slate-100 light:hover:bg-slate-200 light:text-slate-700"
      aria-label={nextLabel}
      title={nextLabel}
    >
      {effectiveTheme === "light" ? (
        <Moon className="w-4 h-4 text-indigo-600" aria-hidden="true" />
      ) : (
        <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
      )}
    </button>
  );
}
