import type { BranchRef } from "@/types/github/branch-ref";
import type { HeadRef } from "@/types/github/head-ref";
import type { Label } from "@/types/github/label";

export interface PullRequest {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly html_url: string;
  readonly updated_at: string;
  readonly merged_at: string | null;
  readonly draft: boolean;
  readonly mergeable?: boolean | null;
  readonly head: HeadRef;
  readonly base: BranchRef;
  readonly labels: readonly Label[];
}
