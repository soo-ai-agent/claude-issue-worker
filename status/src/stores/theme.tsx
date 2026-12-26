import { type Context, createContext, type JSX, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react";

import { DARK_QUERY, type ScreenTheme, getScreenTheme } from "@/lib/theme";
import { type ThemeModeSetting, useThemeMode } from "@/stores/use-theme-mode";
import styles from "./theme.module.css";

const ThemeContext: Context<ThemeModeSetting | null> = createContext<ThemeModeSetting | null>(null);

function watchDarkPreference(onChange: () => void): () => void {
  const query: MediaQueryList = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return (): void => query.removeEventListener("change", onChange);
}

function readDarkPreference(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

export function ThemeProvider({ children }: { children: ReactNode }): JSX.Element {
  const { mode, setMode }: ThemeModeSetting = useThemeMode();
  const prefersDark: boolean = useSyncExternalStore(watchDarkPreference, readDarkPreference);
  const theme: ScreenTheme = getScreenTheme(mode, prefersDark);
  const value: ThemeModeSetting = useMemo((): ThemeModeSetting => ({ mode: mode, setMode: setMode }), [mode, setMode]);

  return (
    <ThemeContext.Provider value={value}>
      <div className={styles.theme} data-theme={theme} data-color-mode={theme}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeModeSetting {
  const value: ThemeModeSetting | null = useContext(ThemeContext);
  if (value === null) {
    throw new Error("useTheme 은 ThemeProvider 안에서만 부른다");
  }
  return value;
}
