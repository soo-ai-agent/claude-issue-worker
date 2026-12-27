import { workspaceRunsOptions } from "@/lib/github/workspace";
import { useQuery } from "@tanstack/react-query";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import {
  DraftFilter,
  type DraftSummary,
  filterDrafts,
  makeDraftSummaries,
} from "@/features/dashboard/utils/draft-threads";
const RECENT_DRAFT_COUNT = 5;

export interface PastDraftsView {
  error: Error | null;
  drafts: DraftSummary[];
  totalCount: number;
}

export function usePastDrafts(currentThreadId: string): PastDraftsView {
  const threadsQuery = useGetDraftThreads();
  const runsQuery = useQuery(workspaceRunsOptions());
  const allDrafts = makeDraftSummaries(threadsQuery.data ?? [], runsQuery.data ?? [], Date.now());
  const drafts = filterDrafts(allDrafts, DraftFilter.OPEN).filter(
    (summary) => summary.id !== currentThreadId,
  );
  return {
    error: threadsQuery.error,
    drafts: drafts.slice(0, RECENT_DRAFT_COUNT),
    totalCount: drafts.length,
  };
}
