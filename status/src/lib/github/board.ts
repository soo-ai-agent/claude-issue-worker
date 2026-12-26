import { queryOptions } from "@tanstack/react-query";

import { findPullRequest } from "@/lib/github/branch";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { branchOfIssue } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { EngineLabel, EngineWorkflow } from "@/config/engine";
import { humanReplied } from "@/utils/comment-kind";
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
// 착수는 10분마다 돌아 저장소 전체 실행 목록을 덮는다. 역할마다 따로 읽어 역할 실행이 밀려나지 않게 한다
const ROLE_WORKFLOW_FILES: readonly string[] = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];
const DISPATCH_WORKFLOW_FILE: string = EngineWorkflow.DISPATCH;
const DISPATCH_RUN_COUNT: number = 10;

/** 워크플로 하나의 최근 실행입니다. 설치하지 않은 워크플로면 빈 목록입니다. */
export async function fetchWorkflowRuns(file: string, count: number): Promise<readonly WorkflowRun[]> {
  try {
    const list: WorkflowRunList = await api.get<WorkflowRunList>(`/actions/workflows/${encodeURIComponent(file)}/runs?per_page=${count}`);
    return list.workflow_runs;
  } catch (error) {
    // 그 역할 워크플로를 설치하지 않은 저장소
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

/** 역할(일꾼·테스터·리뷰어)과 착수 워크플로의 최근 실행을 최신 것부터 읽습니다. */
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

/**
 * 착수했지만 작업 중이 아니고 열린 PR 도 없는 이슈 중, 엔진의 질문 뒤에 사람이 답한 이슈의 번호를 읽습니다.
 * PR 이 있는 이슈는 단계를 PR 로 정해 답 여부를 쓰지 않으므로, 새로 고칠 때마다 코멘트를 읽지 않게 뺍니다.
 */
async function fetchRepliedIssueNumbers(issues: readonly Issue[], pullRequests: readonly PullRequest[]): Promise<number[]> {
  const candidates: Issue[] = issues.filter((issue: Issue): boolean =>
    issue.state === "open" && hasLabel(issue, EngineLabel.SENT) && !hasLabel(issue, EngineLabel.WORKING)
    && findPullRequest(pullRequests, branchOfIssue(issue.number)) === null);
  const replied: boolean[] = await Promise.all(candidates.map(async (issue: Issue): Promise<boolean> =>
    humanReplied(await api.get<Comment[]>(`/issues/${issue.number}/comments?per_page=100`))));
  return candidates.filter((_issue: Issue, index: number): boolean => replied[index]).map((issue: Issue) => issue.number);
}

/** 열린 이슈 전부와 최근에 닫힌 이슈, 열린 PR, 역할의 최근 실행을 읽습니다. */
export async function fetchBoard(): Promise<Board> {
  const issuesRequest: Promise<Issue[]> = api.get<Issue[]>("/issues?labels=claude&state=open&sort=created&direction=asc&per_page=100");
  const closedIssuesRequest: Promise<Issue[]> = api.get<Issue[]>(`/issues?labels=claude&state=closed&sort=updated&direction=desc&per_page=${CLOSED_ISSUE_COUNT}`);
  const pullRequestsRequest: Promise<PullRequest[]> = api.get<PullRequest[]>("/pulls?state=open&per_page=100");
  const runsRequest: Promise<WorkflowRun[]> = fetchRoleRuns();

  // GitHub 의 이슈 목록에는 PR 도 섞여 온다. PR 에는 pull_request 필드가 있다
  // 하나씩 기다리면 앞의 것을 기다리는 동안 뒤의 실패가 처리되지 않은 거부로 남는다
  const [open, closed, pullRequests, runs]: [Issue[], Issue[], PullRequest[], WorkflowRun[]] = await Promise.all([issuesRequest, closedIssuesRequest, pullRequestsRequest, runsRequest]);
  const issues: Issue[] = [...open, ...closed].filter((issue: Issue): boolean => !("pull_request" in issue));
  return {
    issues: issues,
    pullRequests: pullRequests,
    runs: runs,
    repliedIssueNumbers: await fetchRepliedIssueNumbers(issues, pullRequests),
  };
}

/** 보드 조회의 옵션입니다. 여러 feature 의 조회 hook 이 이 옵션 하나를 써서 캐시를 함께 써요. */
export function boardOptions() {
  return queryOptions({ queryKey: boardQueryKeys.board, queryFn: fetchBoard, refetchInterval: RELOAD_INTERVAL_MS });
}
