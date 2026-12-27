import { expect, test } from "vitest";
import { readReviewFindings } from "./review-findings";

test("「## 지적」 절에서 번호가 붙은 줄만 읽는다", () => {
  const report = [
    "## 지적",
    "",
    "1. `a.ts:1` 문제",
    "   - 덧붙인 설명",
    "2. `b.ts:2` 문제",
    "",
    "- **합계:** 바뀌지 않았어요.",
    "",
    "## 확인하지 못한 것",
    "",
    "1. 실행해 보지 않았어요.",
  ];
  expect(readReviewFindings(report)).toEqual(["`a.ts:1` 문제", "`b.ts:2` 문제"]);
});

test("「없음」이면 빈 목록, 지적 절이 없으면 null", () => {
  expect(readReviewFindings(["## 지적", "", "없음", "", "1. 명세와 맞아요."])).toEqual([]);
  expect(readReviewFindings(["VERDICT: APPROVED"])).toBeNull();
});
