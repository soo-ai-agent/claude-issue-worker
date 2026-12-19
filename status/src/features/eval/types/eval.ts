/** 채점기 이름 앞부분이 기준입니다. 엔진의 eval/compare.js 와 같은 이름을 씁니다. */
export enum Criterion {
  DETECT = "detect",
  FALSE_POSITIVE = "fp",
  EVIDENCE = "evidence",
}

export type CriterionScores = Partial<Record<Criterion, number | null>>;

/** 기본 브랜치에 들어간 커밋 하나의 Eval 점수입니다. history.json 의 한 줄입니다. */
export interface EvalPoint {
  readonly sha: string;
  readonly at: string;
  readonly model: string;
  readonly judgeModel: string;
  readonly runs: number;
  readonly costUsd: number;
  readonly overall: number;
  readonly criteria: CriterionScores;
}

export interface EvalFailure {
  readonly run: number;
  readonly grader: string;
  readonly explanation: string;
  readonly rubric: string;
  readonly output: string;
}

export interface EvalCase {
  readonly name: string;
  readonly score: number;
  readonly criteria: CriterionScores;
  readonly failures: readonly EvalFailure[];
}

/** 마지막 결과입니다. latest.json 입니다. */
export interface EvalSummary extends EvalPoint {
  readonly skill: string;
  readonly partial: boolean;
  readonly cases: readonly EvalCase[];
}
