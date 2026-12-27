import { useQuery } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { RELOAD_INTERVAL_MS, RUNNING_INTERVAL_MS } from "@/config/refresh-interval";
import { hasAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { threadsOptions, workspaceRunsOptions } from "@/lib/github/workspace";

// 초안 대화를 모두 읽는다. Claude 가 답하는 대화가 있으면 더 자주 읽는다
export function useGetDraftThreads() {
  const runsQuery = useQuery(workspaceRunsOptions());
  return useQuery({
    ...threadsOptions(ISSUE_DRAFT_WORKSPACE),
    refetchInterval: (query) => {
      const threads = query.state.data ?? [];
      const runs = runsQuery.data ?? [];
      return hasAnsweringDraft(threads, runs, Date.now())
        ? RUNNING_INTERVAL_MS
        : RELOAD_INTERVAL_MS;
    },
  });
}
