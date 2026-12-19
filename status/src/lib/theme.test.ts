import { describe, expect, it } from "vitest";

import { ThemeMode, resolveTheme } from "@/lib/theme";

describe("resolveTheme", () => {
  it("시스템이면 OS 설정을, 아니면 고른 값을 따른다", () => {
    expect(resolveTheme(ThemeMode.SYSTEM, true)).toBe(ThemeMode.DARK);
    expect(resolveTheme(ThemeMode.SYSTEM, false)).toBe(ThemeMode.LIGHT);
    expect(resolveTheme(ThemeMode.LIGHT, true)).toBe(ThemeMode.LIGHT);
    expect(resolveTheme(ThemeMode.DARK, false)).toBe(ThemeMode.DARK);
  });
});
