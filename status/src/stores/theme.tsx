import { type Context, createContext, type JSX, type ReactNode, useContext, useMemo, useSyncExternalStore } from "react";

import { DARK_QUERY, type ResolvedTheme, resolveTheme } from "@/lib/theme";
import { type ThemeModeSetting, useThemeMode } from "@/stores/use-theme-mode";
import styles from "./theme.module.css";

const ThemeContext: Context<ThemeModeSetting | null> = createContext<ThemeModeSetting | null>(null);

// OS 의 밝기 설정은 React 밖(브라우저)의 값이라 matchMedia 로 구독한다. 구독을 풀 함수를 돌려준다
function subscribeToDarkPreference(onChange: () => void): () => void {
  const query: MediaQueryList = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return (): void => query.removeEventListener("change", onChange);
}

function readDarkPreference(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

/**
 * 화면 테마(시스템, 밝게, 어둡게)를 갖고, 실제 테마를 맨 바깥 요소의 속성으로 그립니다.
 * 전역 CSS 는 `:root:has([data-theme="dark"])` 로 이 속성을 보고 색을 고르므로 html 의 속성은 아무도 바꾸지 않아요.
 * data-color-mode 는 마크다운 편집기(@uiw/react-md-editor)가 조상에서 읽는 값입니다.
 */
export function ThemeProvider({ children }: { children: ReactNode }): JSX.Element {
  const { mode, setMode }: ThemeModeSetting = useThemeMode();
  const prefersDark: boolean = useSyncExternalStore(subscribeToDarkPreference, readDarkPreference);
  const theme: ResolvedTheme = resolveTheme(mode, prefersDark);
  const value: ThemeModeSetting = useMemo((): ThemeModeSetting => ({ mode: mode, setMode: setMode }), [mode, setMode]);

  return (
    <ThemeContext.Provider value={value}>
      <div className={styles.theme} data-theme={theme} data-color-mode={theme}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

/** 고른 테마와 그것을 바꾸는 함수를 읽습니다. */
export function useTheme(): ThemeModeSetting {
  const value: ThemeModeSetting | null = useContext(ThemeContext);
  if (value === null) {
    throw new Error("useTheme 은 ThemeProvider 안에서만 부른다");
  }
  return value;
}
