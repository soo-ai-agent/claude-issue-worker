import { api } from "@/api/common/client";
import type { CheckRun, CheckRunList } from "@/types/github";

export const pullRequestQueryKeys = {
  checks: (sha: string) => ["checks", sha] as const,
};

export interface CommitStatus {
  readonly id: number;
  readonly context: string;
  // pending, success, failure, error
  readonly state: string;
  readonly target_url: string | null;
}

interface CombinedStatus {
  readonly statuses: readonly CommitStatus[];
}

// 커밋 상태(statuses API 로 보고하는 외부 CI)를 검사와 같은 꼴로 바꾼다
export function checkOfStatus(status: CommitStatus): CheckRun {
  const isPending: boolean = status.state === "pending";
  return {
    id: status.id,
    name: status.context,
    status: isPending ? "in_progress" : "completed",
    conclusion: isPending ? null : status.state === "success" ? "success" : "failure",
    html_url: status.target_url ?? "",
  };
}

/** 머리 커밋의 검사(check-runs)와 커밋 상태(statuses)를 함께 읽습니다. 엔진도 둘을 함께 봅니다. */
export async function fetchChecks(sha: string): Promise<readonly CheckRun[]> {
  const path: string = `/commits/${encodeURIComponent(sha)}`;
  const listRequest: Promise<CheckRunList> = api.get<CheckRunList>(`${path}/check-runs?per_page=100`);
  const combined: CombinedStatus = await api.get<CombinedStatus>(`${path}/status?per_page=100`);
  return [...(await listRequest).check_runs, ...combined.statuses.map(checkOfStatus)];
}

export interface Merge {
  readonly number: number;
  // 화면에 보이던 커밋만 머지한다. 그사이 커밋이 들어오면 GitHub 이 409 로 거절한다
  readonly sha: string;
  readonly method: string;
}

export function mergePullRequest(merge: Merge): Promise<void> {
  return api.put(`/pulls/${merge.number}/merge`, { sha: merge.sha, merge_method: merge.method });
}
