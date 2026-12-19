/** 채점기 이름 앞부분이 기준입니다. 엔진의 eval/compare.js 와 같은 이름을 씁니다. */
export enum Criterion {
  DETECT = "detect",
  FALSE_POSITIVE = "fp",
  EVIDENCE = "evidence",
}

export type CriterionScores = Partial<Record<Criterion, number | null>>;

/** 기본 브랜치에 들어간 커밋 하나의 Eval 점수입니다. history.json 의 한 줄입니다. 예전 줄에는 묶음 지표가 없어 null 입니다. */
export interface EvalPoint {
  readonly sha: string;
  readonly at: string;
  readonly model: string;
  readonly judgeModel: string;
  readonly runs: number;
  readonly costUsd: number;
  readonly overall: number;
  readonly criteria: CriterionScores;
  readonly gatePassRate: number | null;
  readonly allGatesPass: number | null;
  readonly judgeRepro: number | null;
  readonly latencyP50: number | null;
  // 비용 한도나 인증 문제로 일부만 돈 막음 결과. 예전 줄에는 없어 false 로 읽습니다
  readonly partial: boolean;
}

export interface EvalFailure {
  readonly run: number;
  readonly grader: string;
  readonly explanation: string;
  readonly rubric: string;
  readonly output: string;
}

/** 사례 하나에서 채점기 하나의 결과입니다. 회차가 여럿이면 passRate 가 0 과 1 사이입니다. */
export interface EvalGrader {
  readonly name: string;
  // regex, llm 처럼 claude plugin eval 의 채점기 종류
  readonly type: string;
  readonly criterion: string;
  readonly passRate: number;
  readonly runs: number;
  // 채점 모델이 판정한 회차와 그중 세 표가 같았던 회차
  readonly judged: number;
  readonly unanimous: number;
  readonly explanation: string;
  readonly rubric: string;
}

export interface EvalCase {
  readonly name: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly score: number;
  readonly criteria: CriterionScores;
  readonly allPassed: boolean;
  readonly graders: readonly EvalGrader[];
  // 첫 회차의 스킬의 답
  readonly output: string;
  readonly failures: readonly EvalFailure[];
}

/** 결과 하나입니다. latest.json, <sha>.json, pr/<번호>.json 입니다. */
export interface EvalSummary extends EvalPoint {
  readonly skill: string;
  readonly pr: number | null;
  readonly margin: number;
  readonly cases: readonly EvalCase[];
}

/** 견줄 결과가 어디 있는지입니다. 기본 브랜치 최신, 기본 브랜치의 커밋, PR 입니다. */
export enum EvalSourceKind {
  LATEST = "latest",
  COMMIT = "commit",
  PULL = "pull",
}

export type EvalSource =
  | { readonly kind: EvalSourceKind.LATEST }
  | { readonly kind: EvalSourceKind.COMMIT; readonly sha: string }
  | { readonly kind: EvalSourceKind.PULL; readonly number: number };

/** 기준 결과와 견준 칸 하나의 변화입니다. */
export enum CellChange {
  REGRESSED = "regressed",
  IMPROVED = "improved",
  SAME = "same",
  // 기준 결과에 없던 칸
  NEW = "new",
}

/** 기준 점수의 등급입니다. 칸에는 S, A, W 로 적습니다. */
export enum Grade {
  STRONG = "S",
  ADEQUATE = "A",
  WEAK = "W",
}

/** 사례 × 기준 표의 열입니다. 채점기(통과/실패)와 기준(0~100점) 두 가지입니다. */
export enum ColumnKind {
  GATE = "gate",
  AXIS = "axis",
}

export interface MatrixColumn {
  readonly kind: ColumnKind;
  // 채점기 이름이나 기준 이름
  readonly name: string;
  readonly criterion: string;
}

export interface MatrixCell {
  readonly column: MatrixColumn;
  // 채점기는 통과율, 기준은 점수. 둘 다 0~1 이고 그 사례에 없는 칸이면 null
  readonly now: number | null;
  readonly before: number | null;
  readonly change: CellChange;
  readonly runs: number;
}

export interface CaseDiff {
  readonly evalCase: EvalCase;
  readonly before: EvalCase | null;
  readonly cells: readonly MatrixCell[];
  readonly regressed: number;
  readonly improved: number;
  readonly gatesPassed: number;
  readonly gatesTotal: number;
  readonly axisMean: number | null;
}

export enum CaseFilter {
  ALL = "all",
  REGRESSED = "regressed",
  IMPROVED = "improved",
  FAILED = "failed",
}

/** 차이가 반복해도 날 만큼인지(NOISE), 넘어서는지(SIGNAL)입니다. */
export enum Signal {
  SIGNAL = "signal",
  NOISE = "noise",
}

export enum MetricUnit {
  // 0~1 을 % 로
  PERCENT = "percent",
  // 0~1 을 100점 만점으로
  SCORE = "score",
  SECONDS = "seconds",
  USD = "usd",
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
  readonly key: KpiKey;
  readonly now: number | null;
  readonly before: number | null;
  readonly unit: MetricUnit;
  readonly higherIsBetter: boolean;
  readonly trend: readonly (number | null)[];
  readonly signal: Signal | null;
}

/** 두 결과를 같은 잣대로 놓은 막대 한 줄입니다. 채점기별 통과율과 채점 일관성에 씁니다. */
export interface RateRow {
  readonly name: string;
  readonly now: number | null;
  readonly before: number | null;
}
