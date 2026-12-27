import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { fetchBoard } from "@/lib/github/board";
import { fetchBranchCommits, findPullRequest } from "@/lib/github/branch";
import { api } from "@/lib/api-client";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { Board, BranchCommits, TimelineSource } from "@/types/shared";
import type { Comment, Issue, PullRequest, Repository, RepositoryIssueEvent } from "@/types/github";

const timelineQueryKeys = {
  timeline: ["timeline"] as const,
};

// claude-working 라벨은 일꾼이 끝나면 떨어져, 그 라벨로 고르면 테스트와 리뷰 중인 이슈가 빠진다
function hasBranch(issue: Issue, pullRequests: PullRequest[]): boolean {
  const isSent =
    issue.state === "open" && issue.labels.some((label) => label.name === EngineLabel.SENT);
  return isSent || findPullRequest(pullRequests, getIssueBranch(issue.number)) !== null;
}

async function fetchIssueBranchCommits(
  issue: Issue,
  board: Board,
  defaultBranch: string,
): Promise<BranchCommits> {
  const branch = getIssueBranch(issue.number);
  const pullRequest = findPullRequest(board.pullRequests, branch);
  const baseBranch = pullRequest === null ? defaultBranch : pullRequest.base.ref;
  return { issueNumber: issue.number, commits: await fetchBranchCommits(baseBranch, branch) };
}

async function fetchTimeline(): Promise<TimelineSource> {
  const boardRequest = fetchBoard();
  const labelEventsRequest = api.get<RepositoryIssueEvent[]>("/issues/events?per_page=100");
  const commentsRequest = api.get<Comment[]>(
    "/issues/comments?sort=created&direction=desc&per_page=100",
  );
  const repositoryRequest = api.get<Repository>("");

  const board = await boardRequest;
  const repository = await repositoryRequest;
  const branchCommitsRequests = board.issues
    .filter((issue) => hasBranch(issue, board.pullRequests))
    .map((issue) => fetchIssueBranchCommits(issue, board, repository.default_branch));

  return {
    board,
    labelEvents: await labelEventsRequest,
    comments: await commentsRequest,
    branchCommits: await Promise.all(branchCommitsRequests),
  };
}

export function timelineOptions() {
  return queryOptions({
    queryKey: timelineQueryKeys.timeline,
    queryFn: fetchTimeline,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
