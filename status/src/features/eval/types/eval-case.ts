import type { CriterionScores } from "@/features/eval/types/criterion-scores";
import type { EvalFailure } from "@/features/eval/types/eval-failure";
import type { EvalGrader } from "@/features/eval/types/eval-grader";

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
