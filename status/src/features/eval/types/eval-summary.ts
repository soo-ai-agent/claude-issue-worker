import type { EvalCase } from "@/features/eval/types/eval-case";
import type { EvalPoint } from "@/features/eval/types/eval-point";

/** 결과 하나입니다. latest.json, <sha>.json, pr/<번호>.json 입니다. */
export interface EvalSummary extends EvalPoint {
  readonly skill: string;
  readonly pr: number | null;
  readonly margin: number;
  readonly cases: readonly EvalCase[];
}
