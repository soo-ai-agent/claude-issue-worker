import { readStored, removeStored, writeStored } from "@/lib/storage";

/** 사람이 고른 화면 테마입니다. SYSTEM 은 OS 설정을 따릅니다. */
export enum ThemeMode {
  SYSTEM = "system",
  LIGHT = "light",
  DARK = "dark",
}

// index.html 의 처음 테마 스크립트와 같은 키다
const THEME_KEY: string = "claude-dashboard-theme";
export const DARK_QUERY: string = "(prefers-color-scheme: dark)";

export function loadThemeMode(): ThemeMode {
  const saved: string | null = readStored(THEME_KEY);
  return saved === ThemeMode.LIGHT || saved === ThemeMode.DARK ? saved : ThemeMode.SYSTEM;
}

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ThemeMode.LIGHT | ThemeMode.DARK {
  if (mode === ThemeMode.SYSTEM) {
    return prefersDark ? ThemeMode.DARK : ThemeMode.LIGHT;
  }
  return mode;
}

/** 고른 테마를 이 브라우저에 저장합니다. 시스템은 기본값이라 저장한 것을 지워요. */
export function saveThemeMode(mode: ThemeMode): void {
  if (mode === ThemeMode.SYSTEM) {
    removeStored(THEME_KEY);
  } else {
    writeStored(THEME_KEY, mode);
  }
}

/** 고른 테마를 html 의 data-theme 에 넣습니다. styles.css 가 이 값으로 색을 고릅니다. */
export function applyThemeMode(mode: ThemeMode): void {
  const theme: ThemeMode = resolveTheme(mode, window.matchMedia(DARK_QUERY).matches);
  document.documentElement.dataset.theme = theme;
  // 마크다운 편집기(@uiw/react-md-editor)는 data-color-mode 로 밝기를 고른다
  document.documentElement.dataset.colorMode = theme;
}
