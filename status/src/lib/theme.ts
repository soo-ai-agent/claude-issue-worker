export enum ThemeMode {
  SYSTEM = "system",
  LIGHT = "light",
  DARK = "dark",
}

type ScreenTheme = ThemeMode.LIGHT | ThemeMode.DARK;

export const DARK_QUERY: string = "(prefers-color-scheme: dark)";

export function getScreenTheme(mode: ThemeMode, isSystemDark: boolean): ScreenTheme {
  if (mode === ThemeMode.SYSTEM) {
    return isSystemDark ? ThemeMode.DARK : ThemeMode.LIGHT;
  }
  return mode;
}
