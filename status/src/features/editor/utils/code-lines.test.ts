import { expect, it } from "vitest";

import { limitRange, getLinesInRange, splitLines } from "@/features/editor/utils/code-lines";

it("원문을 줄로 나누고 고른 범위만 꺼낸다", (): void => {
  expect(splitLines("a\nb\n")).toEqual(["a", "b"]);
  expect(getLinesInRange(["a", "b", "c"], { start: 2, end: 3 })).toEqual(["b", "c"]);
  expect(limitRange({ start: 4, end: 9 }, 3)).toEqual({ start: 3, end: 3 });
});
