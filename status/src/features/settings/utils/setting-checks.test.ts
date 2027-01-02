import { expect, test } from "vitest";

import { checkAreaLines, checkKindLines, checkNonNegativeNumber, checkPositiveInteger, checkRatio, checkTimeZone } from "./setting-checks";

test("재작업 횟수는 빈 값이나 1 이상의 정수만 받는다", (): void => {
  expect(["", "3", "12"].map(checkPositiveInteger)).toEqual(["", "", ""]);
  expect(["0", "3회", "3.5", " 3"].every((value: string): boolean => checkPositiveInteger(value) !== "")).toBe(true);
});

test("시간대는 IANA 이름만 받는다", (): void => {
  expect(checkTimeZone("Asia/Seoul")).toBe("");
  expect(checkTimeZone("Seoul")).not.toBe("");
});

test("숫자 칸은 빈 값이나 0 이상의 숫자만 받는다", (): void => {
  expect(["", "0", "2.5"].map(checkNonNegativeNumber)).toEqual(["", "", ""]);
  expect(["-1", "1달러", ".5"].every((value: string): boolean => checkNonNegativeNumber(value) !== "")).toBe(true);
});

test("비율 칸은 0 에서 1 사이만 받는다", (): void => {
  expect(["", "0", "0.1", "1"].map(checkRatio)).toEqual(["", "", "", ""]);
  expect(["1.5", "10", "-0.1"].every((value: string): boolean => checkRatio(value) !== "")).toBe(true);
});

test("종류와 분야는 한 줄에 「이름: 내용」이고, 이름에 쉼표가 없고, 분야의 내용은 스킬 이름이다", (): void => {
  expect(checkKindLines("문서 정리: 문서만, 고친다\n\n조사")).toBe("");
  expect(checkKindLines(": 이름 없음")).toContain("이름이 없어요");
  expect(checkKindLines("추가, 수정: x")).toContain("쉼표");
  expect(checkAreaLines("백엔드: api-rules, db_rules\n데이터:\n모바일")).toBe("");
  expect(checkAreaLines("백엔드: 디비 규칙")).toContain("스킬 이름");
});
