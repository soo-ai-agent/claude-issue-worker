export interface CaseDiff {
  evalCase: EvalCase;
  baselineCase: EvalCase | null;
  cells: MatrixCell[];
  regressedCount: number;
  improvedCount: number;
  passedGraderCount: number;
  graderCount: number;
  criterionAverage: number | null;
}

export enum CaseFilter {
  ALL = "all",
  REGRESSED = "regressed",
  IMPROVED = "improved",
  FAILED = "failed",
}

export enum CellChange {
  REGRESSED = "regressed",
  IMPROVED = "improved",
  SAME = "same",
  NEW = "new",
}

export enum ColumnKind {
  GRADER = "grader",
  CRITERION = "criterion",
}

export type CriterionScores = Partial<Record<Criterion, number | null>>;

export enum Criterion {
  DETECT = "detect",
  FALSE_POSITIVE = "fp",
  EVIDENCE = "evidence",
}

export interface EvalCase {
  name: string;
  description: string;
  tags: string[];
  criteria: CriterionScores;
  allPassed: boolean;
  graders: EvalGrader[];
  output: string;
  failures: unknown[];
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

export interface EvalPoint {
  sha: string;
  at: string;
  model: string;
  judgeModel: string;
  runs: number;
  costUsd: number;
  overall: number;
  criteria: CriterionScores;
  gatePassRate: number | null;
  allGatesPass: number | null;
  judgeRepro: number | null;
  latencyP50: number | null;
  partial: boolean;
}

export enum EvalSourceKind {
  LATEST = "latest",
  COMMIT = "commit",
  PULL = "pull",
}

export type EvalSource = { kind: EvalSourceKind.LATEST } | { kind: EvalSourceKind.COMMIT; sha: string } | { kind: EvalSourceKind.PULL; number: number };

export interface EvalSummary extends EvalPoint {
  margin: number;
  problems: string[] | null;
  cases: EvalCase[];
}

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
  candidate: number | null;
  baseline: number | null;
  unit: MetricUnit;
  isHigherBetter: boolean;
  trend: (number | null)[];
  signal: Signal | null;
}

export interface MatrixCell {
  column: MatrixColumn;
  candidate: number | null;
  baseline: number | null;
  change: CellChange;
  runs: number;
  baselineRuns: number;
}

export interface MatrixColumn {
  kind: ColumnKind;
  name: string;
  criterion: string;
}

export enum MetricUnit {
  PERCENT = "percent",
  SCORE = "score",
  SECONDS = "seconds",
  USD = "usd",
}

export interface RateRow {
  name: string;
  candidate: number | null;
  baseline: number | null;
}

export enum Signal {
  SIGNAL = "signal",
  NOISE = "noise",
}
