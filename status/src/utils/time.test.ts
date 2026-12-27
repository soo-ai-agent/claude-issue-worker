import { expect, test } from "vitest";

import {
  getDaysLeftText,
  countDaysUntil,
  getDueDayText,
  getFullTimeText,
  getShortTimeText,
} from "./time";

const NOW = new Date(2026, 11, 19, 16, 30);

function localIso(year: number, month: number, day: number, hour: number, minute: number): string {
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

test("오늘은 시각만, 올해는 날짜와 시각, 그 전은 날짜만 쓴다", () => {
  expect(getShortTimeText(localIso(2026, 12, 19, 9, 5), NOW)).toBe("09:05");
  expect(getShortTimeText(localIso(2026, 12, 18, 23, 59), NOW)).toBe("12월 18일 23:59");
  expect(getShortTimeText(localIso(2026, 3, 7, 14, 0), NOW)).toBe("3월 7일 14:00");
  expect(getShortTimeText(localIso(2025, 12, 19, 16, 30), NOW)).toBe("2025년 12월 19일");
});

test("온전한 시각은 연도부터 분까지 쓴다", () => {
  expect(getFullTimeText(localIso(2026, 3, 7, 4, 9))).toBe("2026년 3월 7일 04:09");
});

test("마감일은 UTC 날짜 부분으로 세어 시간대에 밀리지 않는다", () => {
  expect(countDaysUntil("2026-12-21T08:00:00Z", NOW)).toBe(2);
  expect(countDaysUntil("2026-12-19T23:59:59Z", NOW)).toBe(0);
  expect(countDaysUntil("2026-12-17T00:00:00Z", NOW)).toBe(-2);
  expect(countDaysUntil("2027-01-01T08:00:00Z", NOW)).toBe(13);
  expect(getDueDayText("2026-12-21T08:00:00Z")).toBe("12월 21일");
  expect([getDaysLeftText(2), getDaysLeftText(0), getDaysLeftText(-2)]).toEqual([
    "D-2",
    "오늘 마감",
    "2일 지남",
  ]);
});
