import { expect, test } from "vitest";

import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";

import { cellDetailText, cellText, cellTitle } from "./cell";

const GATE = { kind: ColumnKind.GATE, name: "detect-bug", criterion: "detect" };
const AXIS = { kind: ColumnKind.AXIS, name: "detect", criterion: "detect" };

test("채점기 칸은 통과, 실패, 회차 수로, 기준 칸은 등급으로 적는다", () => {
  expect(cellText(GATE, 1, 3)).toBe("통과");
  expect(cellText(GATE, 0, 3)).toBe("실패");
  expect(cellText(GATE, 2 / 3, 3)).toBe("2/3");
  expect(cellText(AXIS, 0.6, 0)).toBe("A");
  expect(cellText(GATE, null, 0)).toBe("");
  expect(cellTitle({ column: GATE, now: 0, before: 1, change: CellChange.REGRESSED, runs: 1 })).toBe("detect-bug · 기준 통과 → 후보 실패");
  expect(cellTitle({ column: AXIS, now: 1, before: 1, change: CellChange.SAME, runs: 0 })).toBe("결함 탐지 · 강함 100점");
});

test("옆 창에는 기준 칸을 등급 이름과 점수로 풀어 쓴다", () => {
  expect(cellDetailText(AXIS, 0.25, 0)).toBe("약함 25점");
  expect(cellDetailText(GATE, 1, 3)).toBe("통과");
  expect(cellDetailText(GATE, null, 3)).toBe("없음");
});
