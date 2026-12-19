import { expect, test } from "vitest";

import { checkPositiveInteger, checkTimeZone } from "./setting-checks";

test("재작업 횟수는 빈 값이나 1 이상의 정수만 받는다", () => {
  expect(["", "3", "12"].map(checkPositiveInteger)).toEqual([null, null, null]);
  expect(["0", "3회", "3.5", " 3"].every((value: string) => checkPositiveInteger(value) !== null)).toBe(true);
});

test("시간대는 IANA 이름만 받는다", () => {
  expect(checkTimeZone("Asia/Seoul")).toBeNull();
  expect(checkTimeZone("Seoul")).not.toBeNull();
});
