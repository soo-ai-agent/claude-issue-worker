import { describe, expect, it } from "vitest";

import { ThemeMode, getScreenTheme } from "@/lib/theme";

describe("getScreenTheme", () => {
  it("시스템이면 OS 설정을, 아니면 고른 값을 따른다", () => {
    expect(getScreenTheme(ThemeMode.SYSTEM, true)).toBe(ThemeMode.DARK);
    expect(getScreenTheme(ThemeMode.SYSTEM, false)).toBe(ThemeMode.LIGHT);
    expect(getScreenTheme(ThemeMode.LIGHT, true)).toBe(ThemeMode.LIGHT);
    expect(getScreenTheme(ThemeMode.DARK, false)).toBe(ThemeMode.DARK);
  });
});
