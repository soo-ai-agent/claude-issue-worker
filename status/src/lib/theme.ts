/** 사람이 고른 화면 테마입니다. SYSTEM 은 OS 설정을 따릅니다. */
export enum ThemeMode {
  SYSTEM = "system",
  LIGHT = "light",
  DARK = "dark",
}

/** 화면에 실제로 입히는 테마입니다. 밝게나 어둡게 둘 중 하나예요. */
export type ResolvedTheme = ThemeMode.LIGHT | ThemeMode.DARK;

export const DARK_QUERY: string = "(prefers-color-scheme: dark)";

/** 고른 테마와 OS 설정으로 실제 테마를 정합니다. */
export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === ThemeMode.SYSTEM) {
    return prefersDark ? ThemeMode.DARK : ThemeMode.LIGHT;
  }
  return mode;
}
