import type { Ring } from "@/features/impact/types/ring";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLine } from "@/features/impact/types/ring-line";

export interface OmittedHop {
  readonly hop: number;
  readonly isPartial: boolean;
}

export interface RingLayout {
  readonly dots: readonly RingDot[];
  readonly lines: readonly RingLine[];
  readonly rings: readonly Ring[];
  readonly halfSize: number;
  readonly omittedCount: number;
  readonly firstOmittedHop: OmittedHop | null;
}
