// 이슈, PR, 실행을 한꺼번에 읽는다. 여러 화면이 이 하나를 나눠 쓴다
import { queryOptions } from "@tanstack/react-query";

import { findPullRequest } from "@/lib/github/branch";
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { loadToken } from "@/lib/token";
import { getIssueBranch } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { EngineLabel, EngineWorkflow } from "@/config/engine";
import { hasPersonReply } from "@/utils/comment-kind";
import type { Board } from "@/types/shared";
import type { Comment, Issue, PullRequest, WorkflowRun, WorkflowRunList } from "@/types/github";

const boardQueryKeys = {
  board: ["board"] as const,
};

const CLOSED_ISSUE_COUNT = 30;
const ROLE_RUN_COUNT = 50;
// 착수가 10분마다 돌아 전체 실행 목록을 채우므로, 역할마다 따로 읽어야 역할 실행이 빠지지 않는다
const ROLE_WORKFLOW_FILES = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];
const DISPATCH_RUN_COUNT = 10;

export async function fetchWorkflowRuns(file: string, count: number): Promise<WorkflowRun[]> {
  const runsPath = `/actions/workflows/${encodeURIComponent(file)}/runs?per_page=${count}`;
  const list = await getOrNull(api.get<WorkflowRunList>(runsPath), [404]);
  return list === null ? [] : list.workflow_runs;
}

export async function fetchRoleRuns(): Promise<WorkflowRun[]> {
  const requests = [
    ...ROLE_WORKFLOW_FILES.map((file) => fetchWorkflowRuns(file, ROLE_RUN_COUNT)),
    fetchWorkflowRuns(EngineWorkflow.DISPATCH, DISPATCH_RUN_COUNT),
  ];
  const lists = await Promise.all(requests);
  return lists
    .flat()
    .toSorted((left, right) => right.run_started_at.localeCompare(left.run_started_at));
}

function hasLabel(issue: Issue, name: string): boolean {
  return issue.labels.some((label) => label.name === name);
}

// 착수가 질문을 남기고 사람의 답을 기다리는 이슈인지
function isWaitingForReply(issue: Issue, pullRequests: PullRequest[]): boolean {
  if (issue.state !== "open") {
    return false;
  }
  const isWorking = hasLabel(issue, EngineLabel.WORKING);
  if (!hasLabel(issue, EngineLabel.SENT) || isWorking) {
    return false;
  }
  return findPullRequest(pullRequests, getIssueBranch(issue.number)) === null;
}

async function fetchHasPersonReply(issue: Issue): Promise<boolean> {
  const comments = await api.get<Comment[]>(`/issues/${issue.number}/comments?per_page=100`);
  return hasPersonReply(comments);
}

// 질문에 사람이 답을 단 이슈의 번호
async function fetchRepliedIssueNumbers(
  issues: Issue[],
  pullRequests: PullRequest[],
): Promise<number[]> {
  const waitingIssues = issues.filter((issue) => isWaitingForReply(issue, pullRequests));
  const hasReplies = await Promise.all(waitingIssues.map(fetchHasPersonReply));
  const repliedIssues = waitingIssues.filter((_issue, index) => hasReplies[index]);
  return repliedIssues.map((issue) => issue.number);
}

export async function fetchBoard(): Promise<Board> {
  const [open, closed, pullRequests, runs] = await Promise.all([
    api.get<Issue[]>("/issues?labels=claude&state=open&sort=created&direction=asc&per_page=100"),
    api.get<Issue[]>(
      `/issues?labels=claude&state=closed&sort=updated&direction=desc&per_page=${CLOSED_ISSUE_COUNT}`,
    ),
    api.get<PullRequest[]>("/pulls?state=open&per_page=100"),
    fetchRoleRuns(),
  ]);
  // GitHub 은 이슈 목록에 PR 도 섞어 준다
  const issues = [...open, ...closed].filter((issue) => !("pull_request" in issue));
  return {
    issues,
    pullRequests,
    runs,
    repliedIssueNumbers: await fetchRepliedIssueNumbers(issues, pullRequests),
  };
}

// 저장소가 막혀 토큰을 읽지 못하는 브라우저도 토큰이 없는 것으로 본다
function hasToken(): boolean {
  try {
    return loadToken() !== "";
  } catch {
    return false;
  }
}

export function boardOptions() {
  return queryOptions({
    queryKey: boardQueryKeys.board,
    queryFn: fetchBoard,
    // 토큰이 없으면 GitHub 이 401 로 답할 뿐이라 읽지 않는다. 토큰 화면에서도 맨 바깥 틀과 「지금」 띠가 보드를 찾는다.
    // 값이 아니라 함수로 넘겨, 화면을 다시 그리지 않아도 토큰을 넣은 바로 뒤의 다시 읽기부터 읽게 한다
    enabled: hasToken,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
