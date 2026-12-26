import type { BranchRef } from "@/types/github/branch-ref";

export interface HeadRef extends BranchRef {
  readonly sha: string;
  // 브랜치가 있는 저장소. 포크가 지워졌으면 null
  readonly repo?: { readonly full_name: string } | null;
}
