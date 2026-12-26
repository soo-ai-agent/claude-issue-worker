import { useCallback, useState } from "react";

import { readStored, removeStored, writeStored } from "@/lib/storage";
import { ThemeMode } from "@/lib/theme";

const THEME_KEY: string = "claude-dashboard-theme";

export interface ThemeModeSetting {
  readonly mode: ThemeMode;
  readonly setMode: (mode: ThemeMode) => void;
}

// 저장한 적이 없거나 모르는 값이면 기본값(시스템)이다
function readThemeMode(): ThemeMode {
  const saved: string | null = readStored(THEME_KEY);
  return saved === ThemeMode.LIGHT || saved === ThemeMode.DARK ? saved : ThemeMode.SYSTEM;
}

/**
 * 사람이 고른 화면 테마 설정입니다. 저장소 키, 기본값, 읽기, 저장을 모두 맡아요.
 * ThemeProvider 안에서만 부릅니다. 다른 곳은 useTheme() 으로 읽어요.
 */
export function useThemeMode(): ThemeModeSetting {
  const [mode, setStoredMode] = useState<ThemeMode>(readThemeMode);

  // Context value 의 의존성이라 렌더마다 새 함수가 되지 않게 묶는다
  const setMode: (next: ThemeMode) => void = useCallback((next: ThemeMode): void => {
    setStoredMode(next);
    // 시스템은 기본값이라 저장한 것을 지운다
    if (next === ThemeMode.SYSTEM) {
      removeStored(THEME_KEY);
    } else {
      writeStored(THEME_KEY, next);
    }
  }, []);

  return { mode: mode, setMode: setMode };
}
