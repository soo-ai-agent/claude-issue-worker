import { queryOptions } from "@tanstack/react-query";

import { findPullRequest, readPullRequest, type PullRequestResponse } from "@/lib/github/branch";
import { getComments } from "@/lib/github/comments";
import { getWorkflowRuns } from "@/lib/github/run";
import { api } from "@/lib/api-client";
import { loadToken } from "@/lib/token";
import { getIssueBranch } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { EngineLabel, EngineWorkflow } from "@/config/engine";
import { hasLabel } from "@/utils/claude-label";
import { hasPersonReply } from "@/utils/comment-kind";
import type { Board } from "@/types/shared";
import type { Comment, Issue, Milestone, PullRequest, WorkflowRun } from "@/types/github";

const boardQueryKeys = {
  board: ["board"] as const,
};

const CLOSED_ISSUE_COUNT: number = 30;
const ROLE_RUN_COUNT: number = 50;
// 착수가 10분마다 돌아 전체 실행 목록을 채우므로, 역할마다 따로 읽어야 역할 실행이 빠지지 않는다
const ROLE_WORKFLOWS: EngineWorkflow[] = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];
const DISPATCH_RUN_COUNT: number = 10;

export async function getRoleRuns(): Promise<WorkflowRun[]> {
  const requests: Promise<WorkflowRun[]>[] = [
    ...ROLE_WORKFLOWS.map((workflow: EngineWorkflow): Promise<WorkflowRun[]> => getWorkflowRuns(workflow, ROLE_RUN_COUNT)),
    getWorkflowRuns(EngineWorkflow.DISPATCH, DISPATCH_RUN_COUNT),
  ];
  const lists: WorkflowRun[][] = await Promise.all(requests);
  return lists.flat().toSorted((left: WorkflowRun, right: WorkflowRun): number => right.run_started_at.localeCompare(left.run_started_at));
}

interface MilestoneResponse extends Omit<Milestone, "due_on"> {
  due_on: string | null;
}

export interface IssueResponse extends Omit<Issue, "body" | "milestone"> {
  body: string | null;
  milestone: MilestoneResponse | null;
}

export function readIssue(response: IssueResponse): Issue {
  const { body, milestone }: IssueResponse = response;
  return {
    ...response,
    body: body ?? "",
    milestone: milestone === null ? null : { ...milestone, due_on: milestone.due_on ?? "" },
  };
}

function isWaitingForReply(issue: Issue, pullRequests: readonly PullRequest[]): boolean {
  if (issue.state !== "open") {
    return false;
  }
  const isWorking: boolean = hasLabel(issue, EngineLabel.WORKING);
  if (!hasLabel(issue, EngineLabel.SENT) || isWorking) {
    return false;
  }
  return findPullRequest(pullRequests, getIssueBranch(issue.number)) === null;
}

async function checkPersonReply(issue: Issue): Promise<boolean> {
  const comments: Comment[] = await getComments(issue.number);
  return hasPersonReply(comments);
}

async function getRepliedIssueNumbers(issues: readonly Issue[], pullRequests: readonly PullRequest[]): Promise<number[]> {
  const waitingIssues: Issue[] = issues.filter((issue: Issue): boolean => isWaitingForReply(issue, pullRequests));
  const hasReplies: boolean[] = await Promise.all(waitingIssues.map(checkPersonReply));
  const repliedIssues: Issue[] = waitingIssues.filter((_issue: Issue, index: number): boolean => hasReplies[index]);
  return repliedIssues.map((issue: Issue): number => issue.number);
}

export async function getBoard(): Promise<Board> {
  const [open, closed, pulls, runs]: [IssueResponse[], IssueResponse[], PullRequestResponse[], WorkflowRun[]] = await Promise.all([
    api.get<IssueResponse[]>("/issues?labels=claude&state=open&sort=created&direction=asc&per_page=100"),
    api.get<IssueResponse[]>(`/issues?labels=claude&state=closed&sort=updated&direction=desc&per_page=${CLOSED_ISSUE_COUNT}`),
    api.get<PullRequestResponse[]>("/pulls?state=open&per_page=100"),
    getRoleRuns(),
  ]);
  // GitHub 은 이슈 목록에 PR 도 섞어 준다
  const issueResponses: IssueResponse[] = [...open, ...closed].filter((response: IssueResponse): boolean => !("pull_request" in response));
  const issues: Issue[] = issueResponses.map(readIssue);
  const pullRequests: PullRequest[] = pulls.map(readPullRequest);
  return {
    issues,
    pullRequests,
    runs,
    repliedIssueNumbers: await getRepliedIssueNumbers(issues, pullRequests),
  };
}

function hasToken(): boolean {
  return loadToken() !== "";
}

export function boardOptions() {
  return queryOptions({
    queryKey: boardQueryKeys.board,
    queryFn: getBoard,
    // 값이 아니라 함수로 넘겨야, 화면을 다시 그리지 않아도 방금 넣은 토큰으로 읽는다
    enabled: hasToken,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
