import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import type { CheckRun } from "@/types/github";

interface CheckRunResponse extends Omit<CheckRun, "conclusion"> {
  conclusion: string | null;
}

interface CommitStatus {
  id: number;
  context: string;
  state: string;
  target_url: string | null;
}

interface CheckRunList {
  check_runs: CheckRunResponse[];
}

interface CommitStatusList {
  statuses: CommitStatus[];
}

export function checksOptions(sha: string) {
  return queryOptions({
    queryKey: ["checks", sha],
    queryFn: (): Promise<CheckRun[]> => getChecks(sha),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

// GitHub 은 검사 결과를 새 방식(check-runs)과 옛 방식(status) 두 곳에 나눠 둔다
async function getChecks(sha: string): Promise<CheckRun[]> {
  const commitPath: string = `/commits/${encodeURIComponent(sha)}`;
  const [checkRunList, statusList]: [CheckRunList, CommitStatusList] = await Promise.all([
    api.get<CheckRunList>(`${commitPath}/check-runs?per_page=100`),
    api.get<CommitStatusList>(`${commitPath}/status?per_page=100`),
  ]);
  return [...checkRunList.check_runs.map(readCheckRun), ...statusList.statuses.map(makeCheckFromStatus)];
}

function readCheckRun(response: CheckRunResponse): CheckRun {
  return { ...response, conclusion: response.conclusion ?? "" };
}

export function makeCheckFromStatus(status: CommitStatus): CheckRun {
  return {
    id: status.id,
    name: status.context,
    status: status.state === "pending" ? "in_progress" : "completed",
    conclusion: findConclusion(status.state),
    html_url: status.target_url ?? "",
  };
}

function findConclusion(state: string): string {
  if (state === "pending") {
    return "";
  }
  return state === "success" ? "success" : "failure";
}

export interface Merge {
  number: number;
  // 그사이 새 커밋이 들어오면 GitHub 이 이 값을 보고 409 로 병합을 막는다
  sha: string;
  method: string;
}

export function mergePullRequest(merge: Merge): Promise<void> {
  return api.put(`/pulls/${merge.number}/merge`, { sha: merge.sha, merge_method: merge.method });
}
