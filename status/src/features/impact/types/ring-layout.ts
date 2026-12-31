import type { Ring } from "@/features/impact/types/ring";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLine } from "@/features/impact/types/ring-line";

export interface RingLayout {
  dots: RingDot[];
  lines: RingLine[];
  rings: Ring[];
  halfSize: number;
  omittedCount: number;
  firstOmittedHop: { hop: number; isPartial: boolean } | null;
}
