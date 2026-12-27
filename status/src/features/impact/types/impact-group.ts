import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactHop } from "@/features/impact/types/impact-hop";

export interface ImpactGroup {
  hop: ImpactHop;
  files: ImpactFile[];
}
