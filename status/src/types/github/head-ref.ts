import type { BranchRef } from "@/types/github/branch-ref";

export interface HeadRef extends BranchRef {
  readonly sha: string;
  readonly repo?: { readonly full_name: string } | null;
}
