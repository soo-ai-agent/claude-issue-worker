import { expect, test } from "vitest";

import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";

import { resultPathOf, sourceOf, sourceParamOf } from "./source";

test("주소 값을 결과 파일 경로로 바꾸고, 경로를 벗어나는 값은 받지 않는다", () => {
  expect(resultPathOf("code-reviewer", sourceOf("latest")!)).toBe("results/code-reviewer/latest.json");
  expect(resultPathOf("code-reviewer", sourceOf("pr-12")!)).toBe("results/code-reviewer/pr/12.json");
  expect(resultPathOf("code-reviewer", sourceOf("50bbf2f")!)).toBe("results/code-reviewer/50bbf2f.json");
  expect(sourceParamOf({ kind: EvalSourceKind.PULL, number: 3 })).toBe("pr-3");
  expect(sourceOf("../latest")).toBeNull();
  expect(sourceOf("pr-1/../x")).toBeNull();
  expect(sourceOf(null)).toBeNull();
});
