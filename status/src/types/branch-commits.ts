import type { Commit } from "@/types/github/commit";

export interface BranchCommits {
  issueNumber: number;
  commits: Commit[];
}
