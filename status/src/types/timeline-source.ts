import type { Board } from "@/types/board";
import type { BranchCommits } from "@/types/branch-commits";
import type { Comment } from "@/types/github/comment";
import type { RepositoryIssueEvent } from "@/types/github/repository-issue-event";

/** 저장소 전체 타임라인을 그리는 데 읽는 것입니다. */
export interface TimelineSource {
  readonly board: Board;
  readonly labelEvents: readonly RepositoryIssueEvent[];
  readonly comments: readonly Comment[];
  readonly branchCommits: readonly BranchCommits[];
}
