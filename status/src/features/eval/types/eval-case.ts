import type { CriterionScores } from "@/features/eval/types/criterion-scores";
import type { EvalFailure } from "@/features/eval/types/eval-failure";
import type { EvalGrader } from "@/features/eval/types/eval-grader";

export interface EvalCase {
  readonly name: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly score: number;
  readonly criteria: CriterionScores;
  readonly allPassed: boolean;
  readonly graders: readonly EvalGrader[];
  readonly output: string;
  readonly failures: readonly EvalFailure[];
}
