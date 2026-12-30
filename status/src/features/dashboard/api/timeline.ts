import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { getBoard } from "@/lib/github/board";
import { getBranchCommits, findPullRequest } from "@/lib/github/branch";
import { api } from "@/lib/api-client";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { Board, BranchCommits, TimelineSource } from "@/types/shared";
import type { Comment, Issue, PullRequest, Repository, RepositoryIssueEvent } from "@/types/github";

export function timelineOptions() {
  return queryOptions({
    queryKey: ["timeline"],
    queryFn: getTimeline,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

// 기다리는 시간을 줄이려고 요청을 먼저 다 보내 놓고, 답은 필요할 때 하나씩 받는다
async function getTimeline(): Promise<TimelineSource> {
  const boardRequest = getBoard();
  const labelEventsRequest = api.get<RepositoryIssueEvent[]>("/issues/events?per_page=100");
  const commentsRequest = api.get<Comment[]>(
    "/issues/comments?sort=created&direction=desc&per_page=100",
  );
  const repositoryRequest = api.get<Repository>("");

  const board = await boardRequest;
  const repository = await repositoryRequest;
  const issuesWithBranch = board.issues.filter((issue) =>
    hasIssueBranch(issue, board.pullRequests),
  );
  const branchCommitsRequests = issuesWithBranch.map((issue) =>
    getIssueBranchCommits(issue, board, repository.default_branch),
  );

  return {
    board,
    labelEvents: await labelEventsRequest,
    comments: await commentsRequest,
    branchCommits: await Promise.all(branchCommitsRequests),
  };
}

// claude-working 라벨은 일꾼이 끝나면 떨어져, 그 라벨로 고르면 테스트와 리뷰 중인 이슈가 빠진다
function hasIssueBranch(issue: Issue, pullRequests: PullRequest[]): boolean {
  if (findPullRequest(pullRequests, getIssueBranch(issue.number)) !== null) {
    return true;
  }
  const hasSentLabel = issue.labels.some((label) => label.name === EngineLabel.SENT);
  return issue.state === "open" && hasSentLabel;
}

async function getIssueBranchCommits(
  issue: Issue,
  board: Board,
  defaultBranch: string,
): Promise<BranchCommits> {
  const branch = getIssueBranch(issue.number);
  const pullRequest = findPullRequest(board.pullRequests, branch);
  const baseBranch = pullRequest === null ? defaultBranch : pullRequest.base.ref;
  return { issueNumber: issue.number, commits: await getBranchCommits(baseBranch, branch) };
}
