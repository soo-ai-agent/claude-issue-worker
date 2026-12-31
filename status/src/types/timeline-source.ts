import type { Board } from "@/types/board";
import type { BranchCommits } from "@/types/branch-commits";
import type { Comment } from "@/types/github/comment";
import type { RepositoryIssueEvent } from "@/types/github/repository-issue-event";

export interface TimelineSource {
  board: Board;
  labelEvents: RepositoryIssueEvent[];
  comments: Comment[];
  branchCommits: BranchCommits[];
}
