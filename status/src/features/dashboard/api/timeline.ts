import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { fetchBoard } from "@/lib/github/board";
import { fetchBranchCommits, findPullRequest } from "@/lib/github/branch";
import { api } from "@/lib/api-client";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { Board } from "@/types/board";
import type { BranchCommits } from "@/types/branch-commits";
import type { TimelineSource } from "@/types/timeline-source";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";
import type { Repository } from "@/types/github/repository";
import type { RepositoryIssueEvent } from "@/types/github/repository-issue-event";

const timelineQueryKeys = {
  timeline: ["timeline"] as const,
};

// claude-working 라벨은 일꾼이 끝나면 떨어져, 그 라벨로 고르면 테스트와 리뷰 중인 이슈가 빠진다
function hasBranch(issue: Issue, pullRequests: readonly PullRequest[]): boolean {
  const isSent: boolean = issue.state === "open" && issue.labels.some((label: Label): boolean => label.name === EngineLabel.SENT);
  return isSent || findPullRequest(pullRequests, getIssueBranch(issue.number)) !== null;
}

async function fetchIssueBranchCommits(issue: Issue, board: Board, defaultBranch: string): Promise<BranchCommits> {
  const branch: string = getIssueBranch(issue.number);
  const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, branch);
  const baseBranch: string = pullRequest === null ? defaultBranch : pullRequest.base.ref;
  return { issueNumber: issue.number, commits: await fetchBranchCommits(baseBranch, branch) };
}

async function fetchTimeline(): Promise<TimelineSource> {
  const boardRequest: Promise<Board> = fetchBoard();
  const labelEventsRequest: Promise<RepositoryIssueEvent[]> = api.get<RepositoryIssueEvent[]>("/issues/events?per_page=100");
  const commentsRequest: Promise<Comment[]> = api.get<Comment[]>("/issues/comments?sort=created&direction=desc&per_page=100");
  const repositoryRequest: Promise<Repository> = api.get<Repository>("");

  const board: Board = await boardRequest;
  const repository: Repository = await repositoryRequest;
  const branchCommitsRequests: Promise<BranchCommits>[] = board.issues
    .filter((issue: Issue): boolean => hasBranch(issue, board.pullRequests))
    .map((issue: Issue): Promise<BranchCommits> => fetchIssueBranchCommits(issue, board, repository.default_branch));

  return {
    board: board,
    labelEvents: await labelEventsRequest,
    comments: await commentsRequest,
    branchCommits: await Promise.all(branchCommitsRequests),
  };
}

export function timelineOptions() {
  return queryOptions({ queryKey: timelineQueryKeys.timeline, queryFn: fetchTimeline, refetchInterval: RELOAD_INTERVAL_MS });
}
