import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalPoint } from "@/features/eval/types/eval-point";

export interface EvalSummary extends EvalPoint {
  margin: number;
  cases: EvalCase[];
}
