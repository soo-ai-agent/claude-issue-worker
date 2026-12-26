export enum ThemeMode {
  SYSTEM = "system",
  LIGHT = "light",
  DARK = "dark",
}

export type ScreenTheme = ThemeMode.LIGHT | ThemeMode.DARK;

export const DARK_QUERY: string = "(prefers-color-scheme: dark)";

export function getScreenTheme(mode: ThemeMode, prefersDark: boolean): ScreenTheme {
  if (mode === ThemeMode.SYSTEM) {
    return prefersDark ? ThemeMode.DARK : ThemeMode.LIGHT;
  }
  return mode;
}
