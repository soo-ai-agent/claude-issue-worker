import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { getBoard } from "@/lib/github/board";
import { getBranchCommits, findPullRequest } from "@/lib/github/branch";
import { readComment, type CommentResponse } from "@/lib/github/comments";
import { getRepository } from "@/lib/github/repository";
import { api } from "@/lib/api-client";
import { getIssueBranch } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { Board, BranchCommits, TimelineSource } from "@/types/shared";
import type { Issue, PullRequest, RepositoryIssueEvent, Label, Repository } from "@/types/github";

export function timelineOptions() {
  return queryOptions({
    queryKey: ["timeline"],
    queryFn: getTimeline,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

async function getTimeline(): Promise<TimelineSource> {
  const [board, labelEvents, comments, repository]: [Board, RepositoryIssueEvent[], CommentResponse[], Repository] = await Promise.all([
    getBoard(),
    api.get<RepositoryIssueEvent[]>("/issues/events?per_page=100"),
    api.get<CommentResponse[]>("/issues/comments?sort=created&direction=desc&per_page=100"),
    getRepository(),
  ]);
  const issuesWithBranch: Issue[] = board.issues.filter((issue: Issue): boolean => hasIssueBranch(issue, board.pullRequests));
  const branchCommits: BranchCommits[] = await Promise.all(issuesWithBranch.map((issue: Issue): Promise<BranchCommits> => getIssueBranchCommits(issue, board, repository.default_branch)));
  return { board, labelEvents, comments: comments.map(readComment), branchCommits };
}

// claude-working 라벨은 일꾼이 끝나면 떨어져, 그 라벨로 고르면 테스트와 리뷰 중인 이슈가 빠진다
function hasIssueBranch(issue: Issue, pullRequests: readonly PullRequest[]): boolean {
  if (findPullRequest(pullRequests, getIssueBranch(issue.number)) !== null) {
    return true;
  }
  const hasSentLabel: boolean = issue.labels.some((label: Label): boolean => label.name === EngineLabel.SENT);
  return issue.state === "open" && hasSentLabel;
}

async function getIssueBranchCommits(issue: Issue, board: Board, defaultBranch: string): Promise<BranchCommits> {
  const branch: string = getIssueBranch(issue.number);
  const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, branch);
  const baseBranch: string = pullRequest === null ? defaultBranch : pullRequest.base.ref;
  return { issueNumber: issue.number, commits: await getBranchCommits(baseBranch, branch) };
}
