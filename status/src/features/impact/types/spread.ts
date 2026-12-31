import type { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { SpreadFile } from "@/features/impact/types/spread-file";

export interface Spread {
  starts: string[];
  unknown: string[];
  docs: string[];
  files: SpreadFile[];
  hops: ImpactHop[];
  total: number;
  tests: number;
  coverage: ImpactCoverage;
  reasons: string[];
}
