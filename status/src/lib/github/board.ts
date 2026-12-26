import { queryOptions } from "@tanstack/react-query";

import { findPullRequest } from "@/lib/github/branch";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { getIssueBranch } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { EngineLabel, EngineWorkflow } from "@/config/engine";
import { hasPersonReply } from "@/utils/comment-kind";
import type { Board } from "@/types/board";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { WorkflowRunList } from "@/types/github/workflow-run-list";

const boardQueryKeys = {
  board: ["board"] as const,
};

const CLOSED_ISSUE_COUNT: number = 30;
const ROLE_RUN_COUNT: number = 50;
// 착수가 10분마다 돌아 전체 실행 목록을 채우므로, 역할마다 따로 읽어야 역할 실행이 빠지지 않는다
const ROLE_WORKFLOW_FILES: readonly string[] = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];
const DISPATCH_WORKFLOW_FILE: string = EngineWorkflow.DISPATCH;
const DISPATCH_RUN_COUNT: number = 10;

export async function fetchWorkflowRuns(file: string, count: number): Promise<readonly WorkflowRun[]> {
  try {
    const list: WorkflowRunList = await api.get<WorkflowRunList>(`/actions/workflows/${encodeURIComponent(file)}/runs?per_page=${count}`);
    return list.workflow_runs;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

export async function fetchRoleRuns(): Promise<WorkflowRun[]> {
  const requests: Promise<readonly WorkflowRun[]>[] = [
    ...ROLE_WORKFLOW_FILES.map((file: string): Promise<readonly WorkflowRun[]> => fetchWorkflowRuns(file, ROLE_RUN_COUNT)),
    fetchWorkflowRuns(DISPATCH_WORKFLOW_FILE, DISPATCH_RUN_COUNT),
  ];
  const runs: WorkflowRun[] = (await Promise.all(requests)).flat();
  return runs.toSorted((a: WorkflowRun, b: WorkflowRun): number => b.run_started_at.localeCompare(a.run_started_at));
}

function hasLabel(issue: Issue, name: string): boolean {
  return issue.labels.some((label: Label): boolean => label.name === name);
}

async function fetchRepliedIssueNumbers(issues: readonly Issue[], pullRequests: readonly PullRequest[]): Promise<number[]> {
  const candidates: Issue[] = issues.filter((issue: Issue): boolean =>
    issue.state === "open" && hasLabel(issue, EngineLabel.SENT) && !hasLabel(issue, EngineLabel.WORKING)
    && findPullRequest(pullRequests, getIssueBranch(issue.number)) === null);
  const replied: boolean[] = await Promise.all(candidates.map(async (issue: Issue): Promise<boolean> =>
    hasPersonReply(await api.get<Comment[]>(`/issues/${issue.number}/comments?per_page=100`))));
  return candidates.filter((_issue: Issue, index: number): boolean => replied[index]).map((issue: Issue) => issue.number);
}

export async function fetchBoard(): Promise<Board> {
  const issuesRequest: Promise<Issue[]> = api.get<Issue[]>("/issues?labels=claude&state=open&sort=created&direction=asc&per_page=100");
  const closedIssuesRequest: Promise<Issue[]> = api.get<Issue[]>(`/issues?labels=claude&state=closed&sort=updated&direction=desc&per_page=${CLOSED_ISSUE_COUNT}`);
  const pullRequestsRequest: Promise<PullRequest[]> = api.get<PullRequest[]>("/pulls?state=open&per_page=100");
  const runsRequest: Promise<WorkflowRun[]> = fetchRoleRuns();

  const [open, closed, pullRequests, runs]: [Issue[], Issue[], PullRequest[], WorkflowRun[]] = await Promise.all([issuesRequest, closedIssuesRequest, pullRequestsRequest, runsRequest]);
  const issues: Issue[] = [...open, ...closed].filter((issue: Issue): boolean => !("pull_request" in issue));
  return {
    issues: issues,
    pullRequests: pullRequests,
    runs: runs,
    repliedIssueNumbers: await fetchRepliedIssueNumbers(issues, pullRequests),
  };
}

export function boardOptions() {
  return queryOptions({ queryKey: boardQueryKeys.board, queryFn: fetchBoard, refetchInterval: RELOAD_INTERVAL_MS });
}
