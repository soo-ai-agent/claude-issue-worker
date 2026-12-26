import type { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";

export interface Impact {
  readonly sha: string;
  readonly changed: number;
  readonly tracked: number;
  readonly total: number;
  readonly tests: number;
  readonly hops: readonly ImpactHop[];
  readonly files: readonly ImpactFile[];
  readonly coverage: ImpactCoverage;
  readonly reasons: readonly string[];
  readonly unresolved: readonly ImpactUnresolved[];
  readonly unresolvedCount: number;
}
