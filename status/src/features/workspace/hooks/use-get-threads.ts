import { type Query, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { hasRunningThread } from "@/features/workspace/utils/workspace";
import { threadsOptions, type workspaceQueryKeys } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

type ThreadsQuery = Query<readonly Thread[], Error, readonly Thread[], ReturnType<typeof workspaceQueryKeys.threads>>;

export function useGetThreads(workspaceName: string): UseQueryResult<readonly Thread[], Error> {
  // 실행 목록은 같은 키로 함께 쓰므로 따로 더 부르지 않는다
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();

  // 어느 대화든 답하는 중이면 활동을 자주 읽는다. 폴더 목록은 304 라 사용량이 들지 않고, 대화 파일은 sha 가 바뀐 것만 읽는다
  function interval(query: ThreadsQuery): number {
    return hasRunningThread(query.state.data ?? [], runsQuery.data ?? [], Date.now()) ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
  }

  return useQuery({ ...threadsOptions(workspaceName), refetchInterval: interval });
}
