import type { BranchRef } from "@/types/github/branch-ref";
import type { HeadRef } from "@/types/github/head-ref";
import type { Label } from "@/types/github/label";

export interface PullRequest {
  number: number;
  title: string;
  state: string;
  html_url: string;
  updated_at: string;
  merged_at: string | null;
  draft: boolean;
  mergeable?: boolean | null;
  head: HeadRef;
  base: BranchRef;
  labels: Label[];
}
