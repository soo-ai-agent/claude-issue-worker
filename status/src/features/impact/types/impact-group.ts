import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactHop } from "@/features/impact/types/impact-hop";

/** 한 단계와 그 단계에서 보여 줄 파일입니다. */
export interface ImpactGroup {
  readonly hop: ImpactHop;
  readonly files: readonly ImpactFile[];
}
