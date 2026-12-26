import { expect, it } from "vitest";

import { clampRange, linesOfRange, linesOfText } from "@/features/editor/utils/code-lines";

it("원문을 줄로 나누고 고른 범위만 꺼낸다", () => {
  expect(linesOfText("a\nb\n")).toEqual(["a", "b"]);
  expect(linesOfRange(["a", "b", "c"], { start: 2, end: 3 })).toEqual(["b", "c"]);
  expect(clampRange({ start: 4, end: 9 }, 3)).toEqual({ start: 3, end: 3 });
});
