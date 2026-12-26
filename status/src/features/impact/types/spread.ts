import type { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { SpreadFile } from "@/features/impact/types/spread-file";

export interface Spread {
  readonly starts: readonly string[];
  readonly unknown: readonly string[];
  readonly docs: readonly string[];
  readonly files: readonly SpreadFile[];
  readonly hops: readonly ImpactHop[];
  readonly total: number;
  readonly tests: number;
  readonly coverage: ImpactCoverage;
  readonly reasons: readonly string[];
}
