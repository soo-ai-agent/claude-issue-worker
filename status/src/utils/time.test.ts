import { expect, test } from "vitest";

import { fullTimeText, shortTimeText } from "./time";

// 지역 시각으로 만들어 시간대와 상관없이 같은 결과가 나오게 한다
const NOW: Date = new Date(2026, 11, 19, 16, 30);

function localIso(year: number, month: number, day: number, hour: number, minute: number): string {
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

test("오늘은 시각만, 올해는 날짜와 시각, 그 전은 날짜만 쓴다", () => {
  expect(shortTimeText(localIso(2026, 12, 19, 9, 5), NOW)).toBe("09:05");
  expect(shortTimeText(localIso(2026, 12, 18, 23, 59), NOW)).toBe("12월 18일 23:59");
  expect(shortTimeText(localIso(2026, 3, 7, 14, 0), NOW)).toBe("3월 7일 14:00");
  expect(shortTimeText(localIso(2025, 12, 19, 16, 30), NOW)).toBe("2025년 12월 19일");
});

test("온전한 시각은 연도부터 분까지 쓴다", () => {
  expect(fullTimeText(localIso(2026, 3, 7, 4, 9))).toBe("2026년 3월 7일 04:09");
});
