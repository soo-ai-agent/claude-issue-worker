import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLine } from "@/features/impact/types/ring-line";

export interface RingLayout {
  readonly dots: readonly RingDot[];
  readonly lines: readonly RingLine[];
  readonly rings: readonly { readonly hop: number; readonly radius: number }[];
  readonly halfSize: number;
  readonly omittedCount: number;
  readonly firstOmittedHop: { readonly hop: number; readonly isPartial: boolean } | null;
}
