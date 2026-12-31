import type { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";

export interface Impact {
  sha: string;
  changed: number;
  tracked: number;
  total: number;
  tests: number;
  hops: ImpactHop[];
  files: ImpactFile[];
  coverage: ImpactCoverage;
  reasons: string[];
  unresolved: ImpactUnresolved[];
  unresolvedCount: number;
}
