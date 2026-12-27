import type { EvalSourceKind } from "@/features/eval/types/eval-source-kind";

export type EvalSource =
  | { kind: EvalSourceKind.LATEST }
  | { kind: EvalSourceKind.COMMIT; sha: string }
  | { kind: EvalSourceKind.PULL; number: number };
