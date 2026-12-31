import type { Thread } from "@/types/thread";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { useQuery, type Query, type UseQueryResult } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { hasAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { threadsOptions } from "@/lib/github/workspace";
import { useGetWorkspaceRuns } from "@/hooks/use-get-workspace-runs";

export function useGetDraftThreads(): UseQueryResult<Thread[], Error> {
  const runsQuery: UseQueryResult<WorkflowRun[], Error> = useGetWorkspaceRuns();
  return useQuery({
    ...threadsOptions(ISSUE_DRAFT_WORKSPACE),
    refetchInterval: (query: Query<Thread[], Error, Thread[], readonly ["workspace-threads", string]>): number => {
      const threads: Thread[] = query.state.data ?? [];
      const runs: WorkflowRun[] = runsQuery.data ?? [];
      return hasAnsweringDraft(threads, runs, Date.now()) ? RUNNING_INTERVAL_MS : RELOAD_INTERVAL_MS;
    },
  });
}
