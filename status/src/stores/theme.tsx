import { createContext, type ReactNode, useContext, useState, useSyncExternalStore, type Context, type JSX } from "react";

import { loadStoredText, saveStoredText } from "@/lib/storage";
import { DARK_QUERY, getScreenTheme, ThemeMode } from "@/lib/theme";
import styles from "./theme.module.css";

const THEME_KEY: string = "claude-dashboard-theme";

export interface Theme {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext: Context<Theme | null> = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }): JSX.Element {
  const [mode, setMode] = useState<ThemeMode>(readSavedMode);
  const isSystemDark: boolean = useSyncExternalStore(watchDarkPreference, readDarkPreference);
  const theme: ThemeMode = getScreenTheme(mode, isSystemDark);

  function changeMode(newMode: ThemeMode): void {
    setMode(newMode);
    saveStoredText(THEME_KEY, newMode === ThemeMode.SYSTEM ? "" : newMode);
  }

  return (
    <ThemeContext.Provider value={{ mode, setMode: changeMode }}>
      <div className={styles.theme} data-theme={theme} data-color-mode={theme}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme: Theme | null = useContext(ThemeContext);
  if (theme === null) {
    throw new Error("useTheme 은 ThemeProvider 안에서만 부른다");
  }
  return theme;
}

function readSavedMode(): ThemeMode {
  const saved: string = loadStoredText(THEME_KEY);
  if (saved === ThemeMode.LIGHT || saved === ThemeMode.DARK) {
    return saved;
  }
  return ThemeMode.SYSTEM;
}

function watchDarkPreference(onChange: () => void): () => void {
  const query: MediaQueryList = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return (): void => query.removeEventListener("change", onChange);
}

function readDarkPreference(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}
