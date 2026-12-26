import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalPoint } from "@/features/eval/types/eval-point";

export interface EvalSummary extends EvalPoint {
  readonly skill: string;
  readonly pr: number | null;
  readonly margin: number;
  readonly cases: readonly EvalCase[];
}
