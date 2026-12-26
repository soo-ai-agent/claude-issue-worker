export enum ThemeMode {
  SYSTEM = "system",
  LIGHT = "light",
  DARK = "dark",
}

export type ResolvedTheme = ThemeMode.LIGHT | ThemeMode.DARK;

export const DARK_QUERY: string = "(prefers-color-scheme: dark)";

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === ThemeMode.SYSTEM) {
    return prefersDark ? ThemeMode.DARK : ThemeMode.LIGHT;
  }
  return mode;
}
