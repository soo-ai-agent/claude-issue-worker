import { type Query, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { useGetWorkspaceRuns } from "@/features/workspace/hooks/use-get-workspace-runs";
import { hasRunningThread } from "@/features/workspace/utils/workspace";
import { threadsOptions, type workspaceQueryKeys } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

type ThreadsQuery = Query<readonly Thread[], Error, readonly Thread[], ReturnType<typeof workspaceQueryKeys.threads>>;

export function useGetThreads(workspaceName: string): UseQueryResult<readonly Thread[], Error> {
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();

  function getReloadInterval(query: ThreadsQuery): number {
    return hasRunningThread(query.state.data ?? [], runsQuery.data ?? [], Date.now()) ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
  }

  return useQuery({ ...threadsOptions(workspaceName), refetchInterval: getReloadInterval });
}
