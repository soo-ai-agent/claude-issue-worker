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
  const saved: string | null = localStorage.getItem(THEME_KEY);
  return saved === ThemeMode.LIGHT || saved === ThemeMode.DARK ? saved : ThemeMode.SYSTEM;
}

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ThemeMode.LIGHT | ThemeMode.DARK {
  if (mode === ThemeMode.SYSTEM) {
    return prefersDark ? ThemeMode.DARK : ThemeMode.LIGHT;
  }
  return mode;
}

/** 고른 테마를 저장하고 html 의 data-theme 에 넣습니다. styles.css 가 이 값으로 색을 고릅니다. */
export function applyThemeMode(mode: ThemeMode): void {
  if (mode === ThemeMode.SYSTEM) {
    localStorage.removeItem(THEME_KEY);
  } else {
    localStorage.setItem(THEME_KEY, mode);
  }
  document.documentElement.dataset.theme = resolveTheme(mode, window.matchMedia(DARK_QUERY).matches);
}
