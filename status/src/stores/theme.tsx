import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react";

import { DARK_QUERY, getScreenTheme } from "@/lib/theme";
import { type ThemeModeSetting, useThemeMode } from "@/stores/use-theme-mode";
import styles from "./theme.module.css";

const ThemeContext = createContext<ThemeModeSetting | null>(null);

function watchDarkPreference(onChange: () => void): () => void {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readDarkPreference(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { mode, setMode } = useThemeMode();
  const prefersDark = useSyncExternalStore(watchDarkPreference, readDarkPreference);
  const theme = getScreenTheme(mode, prefersDark);
  const value = useMemo((): ThemeModeSetting => ({ mode: mode, setMode: setMode }), [mode, setMode]);

  return (
    <ThemeContext.Provider value={value}>
      <div className={styles.theme} data-theme={theme} data-color-mode={theme}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeModeSetting {
  const value = useContext(ThemeContext);
  if (value === null) {
    throw new Error("useTheme 은 ThemeProvider 안에서만 부른다");
  }
  return value;
}
