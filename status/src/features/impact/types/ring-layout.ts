import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLine } from "@/features/impact/types/ring-line";

export interface RingLayout {
  readonly dots: readonly RingDot[];
  readonly lines: readonly RingLine[];
  readonly rings: readonly { readonly hop: number; readonly radius: number }[];
  readonly half: number;
  readonly omitted: number;
  readonly omittedFrom: { readonly hop: number; readonly isPartial: boolean } | null;
}
