import { expect, test } from "vitest";

import { makeCellDetailText, makeCellText, makeCellTitle } from "./cell";
import { CellChange, ColumnKind, Criterion, type MatrixColumn } from "@/features/eval/types";

const GRADER: MatrixColumn = { kind: ColumnKind.GRADER, name: "detect-bug" };
const CRITERION: MatrixColumn = { kind: ColumnKind.CRITERION, name: Criterion.DETECT };

test("채점기 칸은 통과, 실패, 회차 수로, 기준 칸은 등급으로 적는다", (): void => {
  expect(makeCellText(ColumnKind.GRADER, { value: 1, runs: 3 })).toBe("통과");
  expect(makeCellText(ColumnKind.GRADER, { value: 0, runs: 3 })).toBe("실패");
  expect(makeCellText(ColumnKind.GRADER, { value: 2 / 3, runs: 3 })).toBe("2/3");
  expect(makeCellText(ColumnKind.CRITERION, { value: 0.6, runs: 0 })).toBe("A");
  expect(
    makeCellTitle({
      column: GRADER,
      candidate: { value: 0, runs: 1 },
      baseline: { value: 1, runs: 1 },
      change: CellChange.REGRESSED,
    }),
  ).toBe("detect-bug · 기준 통과 → 후보 실패");
  expect(
    makeCellTitle({
      column: CRITERION,
      candidate: { value: 1, runs: 0 },
      baseline: { value: 1, runs: 0 },
      change: CellChange.SAME,
    }),
  ).toBe("결함 탐지 · 강함 100점");
});

test("옆 창에는 기준 칸을 등급 이름과 점수로 풀어 쓴다", (): void => {
  expect(makeCellDetailText(ColumnKind.CRITERION, { value: 0.25, runs: 0 })).toBe("약함 25점");
  expect(makeCellDetailText(ColumnKind.GRADER, { value: 1, runs: 3 })).toBe("통과");
});
