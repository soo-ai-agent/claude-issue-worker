import type { CriterionScores } from "@/features/eval/types/criterion-scores";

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
