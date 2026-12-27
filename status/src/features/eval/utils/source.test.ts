import { expect, test } from "vitest";

import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";

import { getResultPath, readSource, getSourceParam } from "./source";

test("주소 값을 결과 파일 경로로 바꾸고, 경로를 벗어나는 값은 받지 않는다", () => {
  expect(getResultPath("code-reviewer", readSource("latest")!)).toBe(
    "results/code-reviewer/latest.json",
  );
  expect(getResultPath("code-reviewer", readSource("pr-12")!)).toBe(
    "results/code-reviewer/pr/12.json",
  );
  expect(getResultPath("code-reviewer", readSource("50bbf2f")!)).toBe(
    "results/code-reviewer/50bbf2f.json",
  );
  expect(getSourceParam({ kind: EvalSourceKind.PULL, number: 3 })).toBe("pr-3");
  expect(readSource("../latest")).toBeNull();
  expect(readSource("pr-1/../x")).toBeNull();
  expect(readSource(null)).toBeNull();
});
