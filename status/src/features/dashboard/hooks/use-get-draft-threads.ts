import { type Query, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { hasAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { threadsOptions, type workspaceQueryKeys } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

type DraftThreadsQuery = Query<readonly Thread[], Error, readonly Thread[], ReturnType<typeof workspaceQueryKeys.threads>>;

export function useGetDraftThreads(): UseQueryResult<readonly Thread[], Error> {
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();

  function getInterval(query: DraftThreadsQuery): number {
    const isAnswering: boolean = hasAnsweringDraft(query.state.data ?? [], runsQuery.data ?? [], Date.now());
    return isAnswering ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
  }

  return useQuery({ ...threadsOptions(ISSUE_DRAFT_WORKSPACE), refetchInterval: getInterval });
}
