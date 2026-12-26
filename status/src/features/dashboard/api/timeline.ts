import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { fetchBoard } from "@/lib/github/board";
import { fetchBranchCommits, findPullRequest } from "@/lib/github/branch";
import { api } from "@/lib/api-client";
import { branchOfIssue } from "@/config/dashboard";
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

const SENT_LABEL: string = EngineLabel.SENT;

const timelineQueryKeys = {
  timeline: ["timeline"] as const,
};

async function fetchIssueBranchCommits(issue: Issue, board: Board, defaultBranch: string): Promise<BranchCommits> {
  const branch: string = branchOfIssue(issue.number);
  const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, branch);
  let baseBranch: string = defaultBranch;
  if (pullRequest !== null) {
    baseBranch = pullRequest.base.ref;
  }
  return { issueNumber: issue.number, commits: await fetchBranchCommits(baseBranch, branch) };
}

async function fetchTimeline(): Promise<TimelineSource> {
  const boardRequest: Promise<Board> = fetchBoard();
  const labelEventsRequest: Promise<RepositoryIssueEvent[]> = api.get<RepositoryIssueEvent[]>("/issues/events?per_page=100");
  const commentsRequest: Promise<Comment[]> = api.get<Comment[]>("/issues/comments?sort=created&direction=desc&per_page=100");
  const repositoryRequest: Promise<Repository> = api.get<Repository>("");

  const board: Board = await boardRequest;
  const repository: Repository = await repositoryRequest;
  // claude-working 은 일꾼이 끝나면 떨어지므로, 테스트·리뷰 중인 이슈까지 보려면 착수한 열린 이슈나 PR 이 있는 이슈를 읽어요.
  // 착수 전(claude-sent 없음) 이슈는 브랜치가 없어 15초마다 404 비교 요청만 늘리므로 뺍니다.
  const activeIssues: Issue[] = board.issues.filter((issue: Issue): boolean =>
    (issue.state === "open" && issue.labels.some((label: Label): boolean => label.name === SENT_LABEL))
    || findPullRequest(board.pullRequests, branchOfIssue(issue.number)) !== null);
  const branchCommitsRequests: Promise<BranchCommits>[] = activeIssues.map((issue: Issue): Promise<BranchCommits> =>
    fetchIssueBranchCommits(issue, board, repository.default_branch));

  return {
    board: board,
    labelEvents: await labelEventsRequest,
    comments: await commentsRequest,
    branchCommits: await Promise.all(branchCommitsRequests),
  };
}

/** 저장소 전체 타임라인 조회의 옵션입니다. */
export function timelineOptions() {
  return queryOptions({ queryKey: timelineQueryKeys.timeline, queryFn: fetchTimeline, refetchInterval: RELOAD_INTERVAL_MS });
}
