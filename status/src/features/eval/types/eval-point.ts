import type { CriterionScores } from "@/features/eval/types/criterion-scores";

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
  readonly partial: boolean;
}
