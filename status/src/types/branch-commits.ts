import type { Commit } from "@/types/github/commit";

export interface BranchCommits {
  readonly issueNumber: number;
  readonly commits: readonly Commit[];
}
