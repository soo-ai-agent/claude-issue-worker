import type { CriterionScores } from "@/features/eval/types/criterion-scores";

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
