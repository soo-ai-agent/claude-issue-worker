export interface CaseDiff {
  evalCase: EvalCase;
  isNewCase: boolean;
  baselineOutput: string;
  cells: MatrixCell[];
  regressedCount: number;
  improvedCount: number;
  passedGraderCount: number;
}

export enum CaseFilter {
  ALL = "all",
  REGRESSED = "regressed",
  IMPROVED = "improved",
  FAILED = "failed",
}

export enum CellChange {
  EMPTY = "empty",
  REGRESSED = "regressed",
  IMPROVED = "improved",
  SAME = "same",
  NEW = "new",
}

export interface CellScore {
  value: number;
  runs: number;
}

export enum ColumnKind {
  GRADER = "grader",
  CRITERION = "criterion",
}

export interface ComparedCell {
  change: CellChange.SAME | CellChange.REGRESSED | CellChange.IMPROVED;
  column: MatrixColumn;
  candidate: CellScore;
  baseline: CellScore;
}

export type Comparison = { kind: ComparisonKind.NO_BASELINE } | { kind: Exclude<ComparisonKind, ComparisonKind.NO_BASELINE>; baseline: EvalResult };

export enum ComparisonKind {
  COMPARED = "compared",
  NO_BASELINE = "no-baseline",
  PARTIAL = "partial",
  OTHER_CONDITION = "other-condition",
}

export type CriterionScores = Partial<Record<Criterion, number>>;

export enum Criterion {
  DETECT = "detect",
  FALSE_POSITIVE = "fp",
  EVIDENCE = "evidence",
}

export interface Delta {
  sign: number;
  text: string;
}

export interface EvalCase {
  name: string;
  description: string;
  tags: string[];
  criteria: CriterionScores;
  isAllPassed: boolean;
  graders: EvalGrader[];
  output: string;
  hasFailure: boolean;
}

export interface EvalGrader {
  name: string;
  criterion: string;
  passRate: number;
  runs: number;
  judged: number;
  unanimous: number;
  explanation: string;
  rubric: string;
}

export interface EvalMetrics extends Partial<Record<KpiKey, number>> {
  [KpiKey.COST]: number;
}

export interface EvalPoint {
  sha: string;
  at: string;
  model: string;
  judgeModel: string;
  runs: number;
  overall: number;
  criteria: CriterionScores;
  metrics: EvalMetrics;
  isPartial: boolean;
}

export interface EvalResult {
  source: EvalSource;
  label: string;
  summary: EvalSummary;
}

export interface EvalScores extends Pick<EvalSummary, "cases" | "criteria"> {
  metrics: Partial<EvalMetrics>;
}

export enum EvalSourceKind {
  LATEST = "latest",
  COMMIT = "commit",
  PULL = "pull",
}

export type EvalSource = { kind: EvalSourceKind.LATEST } | { kind: EvalSourceKind.COMMIT; sha: string } | { kind: EvalSourceKind.PULL; number: number };

export interface EvalSummary extends EvalPoint {
  margin: number;
  verdict: Verdict;
  problems: string[];
  cases: EvalCase[];
}

export type FilledCell = { change: CellChange.NEW; column: MatrixColumn; candidate: CellScore } | ComparedCell;

export enum Grade {
  STRONG = "S",
  ADEQUATE = "A",
  WEAK = "W",
}

export enum KpiKey {
  ALL_GATES_PASS = "allGatesPass",
  GATE_PASS_RATE = "gatePassRate",
  CRITERION_SCORE = "criterionScore",
  JUDGE_REPRO = "judgeRepro",
  LATENCY = "latencyP50",
  COST = "costUsd",
}

export interface Kpi {
  key: KpiKey;
  unit: MetricUnit;
  isHigherBetter: boolean;
  valueText: string;
  delta: Delta;
  trend: Trend;
  signal: Signal;
}

export type MatrixCell = { change: CellChange.EMPTY; column: MatrixColumn } | FilledCell;

export type MatrixColumn = { kind: ColumnKind.GRADER; name: string } | { kind: ColumnKind.CRITERION; name: Criterion };

export enum MetricUnit {
  PERCENT = "percent",
  SCORE = "score",
  SECONDS = "seconds",
  USD = "usd",
}

export interface RateRow extends ScorePair {
  key: string;
  label: string;
}

export interface ScorePair {
  candidate?: number;
  baseline?: number;
}

export enum Signal {
  SIGNAL = "signal",
  NOISE = "noise",
  UNKNOWN = "unknown",
}

export interface Trend {
  columnCount: number;
  values: TrendValue[];
}

export interface TrendValue {
  index: number;
  value: number;
}

export enum Verdict {
  PASSED = "passed",
  BLOCKED = "blocked",
  UNKNOWN = "unknown",
}
