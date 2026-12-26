import type { ImpactFile } from "@/features/impact/types/impact-file";

export interface SpreadFile extends ImpactFile {
  readonly via: string;
}
