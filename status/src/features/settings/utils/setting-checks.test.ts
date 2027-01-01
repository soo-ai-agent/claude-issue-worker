import { expect, test } from "vitest";

import { checkNonNegativeNumber, checkPositiveInteger, checkRatio, checkTimeZone } from "./setting-checks";

test("재작업 횟수는 빈 값이나 1 이상의 정수만 받는다", (): void => {
  expect(["", "3", "12"].map(checkPositiveInteger)).toEqual([null, null, null]);
  expect(["0", "3회", "3.5", " 3"].every((value: string): boolean => checkPositiveInteger(value) !== null)).toBe(true);
});

test("시간대는 IANA 이름만 받는다", (): void => {
  expect(checkTimeZone("Asia/Seoul")).toBeNull();
  expect(checkTimeZone("Seoul")).not.toBeNull();
});

test("숫자 칸은 빈 값이나 0 이상의 숫자만 받는다", (): void => {
  expect(["", "0", "2.5"].map(checkNonNegativeNumber)).toEqual([null, null, null]);
  expect(["-1", "1달러", ".5"].every((value: string): boolean => checkNonNegativeNumber(value) !== null)).toBe(true);
});

test("비율 칸은 0 에서 1 사이만 받는다", (): void => {
  expect(["", "0", "0.1", "1"].map(checkRatio)).toEqual([null, null, null, null]);
  expect(["1.5", "10", "-0.1"].every((value: string): boolean => checkRatio(value) !== null)).toBe(true);
});
