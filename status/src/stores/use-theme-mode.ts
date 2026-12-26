import { useCallback, useState } from "react";

import { readStored, removeStored, writeStored } from "@/lib/storage";
import { ThemeMode } from "@/lib/theme";

const THEME_KEY: string = "claude-dashboard-theme";

export interface ThemeModeSetting {
  readonly mode: ThemeMode;
  readonly setMode: (mode: ThemeMode) => void;
}

function readThemeMode(): ThemeMode {
  const saved: string | null = readStored(THEME_KEY);
  if (saved === ThemeMode.LIGHT || saved === ThemeMode.DARK) {
    return saved;
  }
  return ThemeMode.SYSTEM;
}

export function useThemeMode(): ThemeModeSetting {
  const [mode, setStoredMode] = useState<ThemeMode>(readThemeMode);

  const setMode: (next: ThemeMode) => void = useCallback((next: ThemeMode): void => {
    setStoredMode(next);
    if (next === ThemeMode.SYSTEM) {
      removeStored(THEME_KEY);
    } else {
      writeStored(THEME_KEY, next);
    }
  }, []);

  return { mode: mode, setMode: setMode };
}
