import { expect, test } from "vitest";

import { makeCellDetailText, makeCellText, makeCellTitle } from "./cell";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";

const GRADER = { kind: ColumnKind.GRADER, name: "detect-bug", criterion: "detect" };
const CRITERION = { kind: ColumnKind.CRITERION, name: "detect", criterion: "detect" };

test("채점기 칸은 통과, 실패, 회차 수로, 기준 칸은 등급으로 적는다", (): void => {
  expect(makeCellText(GRADER, 1, 3)).toBe("통과");
  expect(makeCellText(GRADER, 0, 3)).toBe("실패");
  expect(makeCellText(GRADER, 2 / 3, 3)).toBe("2/3");
  expect(makeCellText(CRITERION, 0.6, 0)).toBe("A");
  expect(makeCellText(GRADER, null, 0)).toBe("");
  expect(
    makeCellTitle({
      column: GRADER,
      candidate: 0,
      baseline: 1,
      change: CellChange.REGRESSED,
      runs: 1,
      baselineRuns: 1,
    }),
  ).toBe("detect-bug · 기준 통과 → 후보 실패");
  expect(
    makeCellTitle({
      column: CRITERION,
      candidate: 1,
      baseline: 1,
      change: CellChange.SAME,
      runs: 0,
      baselineRuns: 0,
    }),
  ).toBe("결함 탐지 · 강함 100점");
});

test("옆 창에는 기준 칸을 등급 이름과 점수로 풀어 쓴다", (): void => {
  expect(makeCellDetailText(CRITERION, 0.25, 0)).toBe("약함 25점");
  expect(makeCellDetailText(GRADER, 1, 3)).toBe("통과");
  expect(makeCellDetailText(GRADER, null, 3)).toBe("없음");
});
