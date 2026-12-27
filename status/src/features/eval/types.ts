export interface CaseDiff {
  evalCase: EvalCase;
  before: EvalCase | null;
  cells: MatrixCell[];
  regressedCount: number;
  improvedCount: number;
  gatesPassed: number;
  gatesTotal: number;
  axisMean: number | null;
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
  GATE = "gate",
  AXIS = "axis",
}

export enum CompareTab {
  SUMMARY = "summary",
  CASES = "cases",
  TREND = "trend",
}

export interface Comparison {
  comparableBaseline: EvalSummary | null;
  hasPartialResult: boolean;
  columns: MatrixColumn[];
  diffs: CaseDiff[];
  regressionCount: number;
  needsReview: boolean;
  regressedCaseNames: string[];
  canFix: boolean;
  candidateLabel: string;
  baselineLabel: string | null;
  axes: RateRow[];
  resultPaths: string[];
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
  score: number;
  criteria: CriterionScores;
  allPassed: boolean;
  graders: EvalGrader[];
  output: string;
  failures: EvalFailure[];
}

export interface EvalFailure {
  run: number;
  grader: string;
  explanation: string;
  rubric: string;
  output: string;
}

export interface EvalGrader {
  name: string;
  type: string;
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

export type EvalSource =
  | { kind: EvalSourceKind.LATEST }
  | { kind: EvalSourceKind.COMMIT; sha: string }
  | { kind: EvalSourceKind.PULL; number: number };

export interface EvalSummary extends EvalPoint {
  skill: string;
  pr: number | null;
  margin: number;
  cases: EvalCase[];
}

export interface FilterCount {
  filter: CaseFilter;
  label: string;
  count: number;
}

export enum FixFailure {
  REQUEST = "REQUEST",
  NO_LOG = "NO_LOG",
}

export enum Grade {
  STRONG = "S",
  ADEQUATE = "A",
  WEAK = "W",
}

export interface Hotspot {
  column: MatrixColumn;
  count: number;
}

export enum KpiKey {
  ALL_GATES_PASS = "allGatesPass",
  GATE_PASS_RATE = "gatePassRate",
  AXIS_SCORE = "axisScore",
  JUDGE_REPRO = "judgeRepro",
  LATENCY = "latencyP50",
  COST = "costUsd",
}

export interface Kpi {
  key: KpiKey;
  now: number | null;
  before: number | null;
  unit: MetricUnit;
  higherIsBetter: boolean;
  trend: (number | null)[];
  signal: Signal | null;
}

export interface MatrixCell {
  column: MatrixColumn;
  now: number | null;
  before: number | null;
  change: CellChange;
  runs: number;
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
  now: number | null;
  before: number | null;
}

export enum Signal {
  SIGNAL = "signal",
  NOISE = "noise",
}

export interface SourceOption {
  value: string;
  label: string;
}
