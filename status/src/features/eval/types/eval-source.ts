import type { EvalSourceKind } from "@/features/eval/types/eval-source-kind";

export type EvalSource =
  | { readonly kind: EvalSourceKind.LATEST }
  | { readonly kind: EvalSourceKind.COMMIT; readonly sha: string }
  | { readonly kind: EvalSourceKind.PULL; readonly number: number };
