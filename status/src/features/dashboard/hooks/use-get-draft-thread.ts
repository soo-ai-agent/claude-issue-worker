import { type Query, type UseQueryResult, useQuery } from "@tanstack/react-query";

import { LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { draftThreadOptions } from "@/features/dashboard/api/draft-threads";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { isAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import type { workspaceQueryKeys } from "@/lib/github/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

type DraftThreadQuery = Query<Thread | null, Error, Thread | null, ReturnType<typeof workspaceQueryKeys.thread>>;

export function useGetDraftThread(threadId: string, isEnabled: boolean, isWaiting: boolean): UseQueryResult<Thread | null, Error> {
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();

  function getInterval(query: DraftThreadQuery): number {
    const isAnswering: boolean = isAnsweringDraft(query.state.data?.turns ?? [], runsQuery.data ?? [], Date.now());
    return isWaiting || isAnswering ? LIVE_INTERVAL_MS : RELOAD_INTERVAL_MS;
  }

  return useQuery({ ...draftThreadOptions(threadId), refetchInterval: getInterval, enabled: isEnabled });
}
