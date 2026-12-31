import type { Hotspot } from "@/features/eval/utils/compare";
import { expect, test } from "vitest";

import { makeColumns, compareCases, filterCases, makeGraderRateRows, makeJudgeRateRows, getRegressionHotspots } from "./compare";
import { makeCellTitle } from "./cell";
import { findPreviousPoint, removeRepeatedCommits } from "./history";
import { getSignal, makeKpis } from "./kpi";
import { CaseFilter } from "@/features/eval/types/case-filter";
import { CellChange } from "@/features/eval/types/cell-change";
import { ColumnKind } from "@/features/eval/types/column-kind";
import { KpiKey } from "@/features/eval/types/kpi-key";
import { Signal } from "@/features/eval/types/signal";
import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalGrader } from "@/features/eval/types/eval-grader";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { Kpi } from "@/features/eval/types/kpi";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";

function makeGrader(name: string, passRate: number, unanimous: number = 1): EvalGrader {
  return {
    name,
    criterion: name.split("-")[0],
    passRate,
    runs: 1,
    judged: 1,
    unanimous,
    explanation: "",
    rubric: "",
  };
}

function makeEvalCase(name: string, graders: EvalGrader[], criteria: EvalCase["criteria"]): EvalCase {
  return {
    name,
    description: "",
    tags: [],
    criteria,
    allPassed: graders.every((found: EvalGrader): boolean => found.passRate === 1),
    graders,
    output: "",
    failures: [],
  };
}

function makeSummary(cases: EvalCase[], point: Partial<EvalPoint> = {}): EvalSummary {
  return {
    sha: "a",
    at: "2026-12-19T00:00:00Z",
    model: "sonnet",
    judgeModel: "haiku",
    runs: 1,
    costUsd: 0.6,
    overall: 1,
    criteria: { detect: 1, fp: 1, evidence: 1 },
    gatePassRate: 1,
    allGatesPass: 1,
    judgeRepro: 1,
    latencyP50: 30,
    margin: 0.1,
    partial: false,
    cases,
    ...point,
  };
}

const BASELINE: EvalSummary = makeSummary([
  makeEvalCase("detect-bug", [makeGrader("detect-bug", 1), makeGrader("evidence-grounded", 1)], {
    detect: 1,
    evidence: 1,
  }),
  makeEvalCase("fp-clean", [makeGrader("fp-verdict", 0)], { fp: 0 }),
]);
const CANDIDATE: EvalSummary = makeSummary(
  [
    makeEvalCase("detect-bug", [makeGrader("detect-bug", 0, 0), makeGrader("evidence-grounded", 1)], { detect: 0, evidence: 1 }),
    makeEvalCase("fp-clean", [makeGrader("fp-verdict", 1)], { fp: 1 }),
    makeEvalCase("detect-name", [makeGrader("detect-name", 1)], { detect: 1 }),
  ],
  { sha: "b", allGatesPass: 2 / 3, gatePassRate: 0.75, costUsd: 0.7 },
);

test("채점기 열을 기준 순서로 두고 사례마다 칸의 회귀와 개선을 센다", (): void => {
  const columns: MatrixColumn[] = makeColumns(CANDIDATE, BASELINE);
  expect(columns.map((column: MatrixColumn): string => `${column.kind}:${column.name}`)).toEqual([
    "grader:detect-bug",
    "grader:detect-name",
    "grader:fp-verdict",
    "grader:evidence-grounded",
    "criterion:detect",
    "criterion:fp",
    "criterion:evidence",
  ]);
  const [bug, clean, name] = compareCases(CANDIDATE, BASELINE, columns);
  expect(bug.regressedCount).toBe(2);
  expect(bug.cells[0].change).toBe(CellChange.REGRESSED);
  expect(bug.passedGraderCount).toBe(1);
  expect(bug.graderCount).toBe(2);
  expect(bug.criterionAverage).toBe(0.5);
  expect(clean.improvedCount).toBe(2);
  expect(name.baselineCase).toBeNull();
  expect(name.cells[1].change).toBe(CellChange.NEW);
  expect(name.cells[0].candidate).toBeNull();
  expect(name.cells[0].change).toBe(CellChange.SAME);

  const diffs: CaseDiff[] = [bug, clean, name];
  expect(filterCases(diffs, CaseFilter.REGRESSED)).toEqual([bug]);
  expect(filterCases(diffs, CaseFilter.IMPROVED)).toEqual([clean]);
  expect(filterCases(diffs, CaseFilter.FAILED)).toEqual([bug]);
  expect(getRegressionHotspots(diffs).map((spot: Hotspot): (string | number)[] => [spot.column.kind, spot.column.name, spot.count])).toEqual([
    [ColumnKind.GRADER, "detect-bug", 1],
    [ColumnKind.CRITERION, "detect", 1],
  ]);
});

test("기준의 통과 횟수는 기준의 반복 횟수로 적는다", (): void => {
  const before = { ...makeGrader("detect-bug", 1 / 3), runs: 3 };
  const now = { ...makeGrader("detect-bug", 1 / 2), runs: 2 };
  const baseline: EvalSummary = makeSummary([makeEvalCase("a", [before], {})], { criteria: {} });
  const candidate: EvalSummary = makeSummary([makeEvalCase("a", [now], {})], { criteria: {} });
  const [diff] = compareCases(candidate, baseline, makeColumns(candidate, baseline));
  expect(makeCellTitle(diff.cells[0])).toBe("detect-bug · 기준 1/3 → 후보 1/2");
});

test("기준 점수 칸은 등급이 바뀔 때만 회귀다", (): void => {
  const baseline: EvalSummary = makeSummary([makeEvalCase("a", [], { detect: 1 })]);
  const candidate: EvalSummary = makeSummary([makeEvalCase("a", [], { detect: 0.85 })]);
  const [diff] = compareCases(candidate, baseline, makeColumns(candidate, baseline));
  expect(diff.cells[0].change).toBe(CellChange.SAME);
});

test("채점기별 통과율과 기준별 채점 일관성을 두 결과에서 나란히 낸다", (): void => {
  expect(makeGraderRateRows(CANDIDATE, BASELINE, makeColumns(CANDIDATE, BASELINE))[0]).toEqual({
    name: "detect-bug",
    candidate: 0,
    baseline: 1,
  });
  expect(makeJudgeRateRows(CANDIDATE, BASELINE)).toEqual([
    { name: "detect", candidate: 0.5, baseline: 1 },
    { name: "fp", candidate: 1, baseline: 1 },
    { name: "evidence", candidate: 1, baseline: 1 },
  ]);
});

test("여유 안의 차이는 흔들림, 넘으면 신호이고 반복이나 추이가 없으면 말하지 않는다", (): void => {
  expect(getSignal(0.95, 1, 0.1, true)).toBe(Signal.NOISE);
  expect(getSignal(0.9, 1, 0.1, true)).toBe(Signal.NOISE);
  expect(getSignal(0.8, 1, 0.1, true)).toBe(Signal.SIGNAL);
  expect(getSignal(0.8, 1, 0.1, false)).toBeNull();
  expect(getSignal(0.8, null, 0.1, true)).toBeNull();
});

test("지표는 기준 결과와 견주고, 기록에 없는 후보는 추이 끝에 붙인다", (): void => {
  const kpis: Kpi[] = makeKpis(CANDIDATE, BASELINE, [BASELINE, makeSummary([], { sha: "c", allGatesPass: 0.5 })]);
  const allPass: Kpi = kpis.find((kpi: Kpi): boolean => kpi.key === KpiKey.ALL_GATES_PASS)!;
  expect(allPass.baseline).toBe(1);
  expect(allPass.trend).toEqual([1, 0.5, 2 / 3]);
  expect(allPass.signal).toBe(Signal.SIGNAL);
  const criterionScore: Kpi = kpis.find((kpi: Kpi): boolean => kpi.key === KpiKey.CRITERION_SCORE)!;
  expect(criterionScore.candidate).toBe(1);
  expect(kpis.find((kpi: Kpi): boolean => kpi.key === KpiKey.COST)!.signal).toBeNull();
});

test("같은 커밋을 다시 돌린 기록은 뒤 줄만 남기고, 기본 기준은 최신과 다른 막음이 아닌 커밋이다", (): void => {
  const history: EvalPoint[] = removeRepeatedCommits([
    makeSummary([], { sha: "a" }),
    makeSummary([], { sha: "b", partial: true }),
    makeSummary([], { sha: "c", overall: 0.5 }),
    makeSummary([], { sha: "c", overall: 0.9 }),
  ]);
  expect(history.map((point: EvalPoint): (string | number)[] => [point.sha, point.overall])).toEqual([
    ["a", 1],
    ["b", 1],
    ["c", 0.9],
  ]);
  expect(findPreviousPoint(history)?.sha).toBe("a");
  expect(findPreviousPoint([makeSummary([], { sha: "a" })])).toBeUndefined();
});
