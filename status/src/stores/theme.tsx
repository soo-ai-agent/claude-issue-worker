// 고른 화면 테마(시스템, 밝게, 어둡게)를 기억하고, 화면 전체에 그 색을 입힌다
import { createContext, type ReactNode, useContext, useState, useSyncExternalStore } from "react";

import { readStored, removeStored, writeStored } from "@/lib/storage";
import { DARK_QUERY, getScreenTheme, ThemeMode } from "@/lib/theme";
import styles from "./theme.module.css";

const THEME_KEY = "claude-dashboard-theme";

interface Theme {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState(readSavedMode);
  // 컴퓨터의 어두운 화면 설정. 화면을 보는 동안 바뀌면 바로 따라간다
  const prefersDark = useSyncExternalStore(watchDarkPreference, readDarkPreference);
  const theme = getScreenTheme(mode, prefersDark);

  function changeMode(newMode: ThemeMode) {
    setMode(newMode);
    if (newMode === ThemeMode.SYSTEM) {
      removeStored(THEME_KEY);
    } else {
      writeStored(THEME_KEY, newMode);
    }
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
  const theme = useContext(ThemeContext);
  if (theme === null) {
    throw new Error("useTheme 은 ThemeProvider 안에서만 부른다");
  }
  return theme;
}

function readSavedMode(): ThemeMode {
  const saved = readStored(THEME_KEY);
  if (saved === ThemeMode.LIGHT || saved === ThemeMode.DARK) {
    return saved;
  }
  return ThemeMode.SYSTEM;
}

function watchDarkPreference(onChange: () => void): () => void {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readDarkPreference(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}
