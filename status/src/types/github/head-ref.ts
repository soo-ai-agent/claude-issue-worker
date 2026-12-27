import type { BranchRef } from "@/types/github/branch-ref";

export interface HeadRef extends BranchRef {
  sha: string;
  repo?: { full_name: string } | null;
}
