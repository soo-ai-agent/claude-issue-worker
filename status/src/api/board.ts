import { api } from "@/api/common/client";
import type { Board } from "@/types/dashboard";
import type { Issue, PullRequest, WorkflowRunList } from "@/types/github";

export const boardQueryKeys = {
  board: ["board"] as const,
};

export async function fetchBoard(): Promise<Board> {
  const issuesRequest: Promise<Issue[]> = api.get<Issue[]>(
    "/issues?labels=claude&state=open&sort=created&direction=asc&per_page=100",
  );
  const pullRequestsRequest: Promise<PullRequest[]> = api.get<PullRequest[]>("/pulls?state=open&per_page=100");
  const runListRequest: Promise<WorkflowRunList> = api.get<WorkflowRunList>("/actions/runs?per_page=50");

  const issues: Issue[] = await issuesRequest;
  const runList: WorkflowRunList = await runListRequest;
  return {
    // GitHub 의 이슈 목록에는 PR 도 섞여 온다. PR 에는 pull_request 필드가 있다
    issues: issues.filter((issue: Issue) => !("pull_request" in issue)),
    pullRequests: await pullRequestsRequest,
    runs: runList.workflow_runs,
  };
}
