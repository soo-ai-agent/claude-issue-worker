import type { UseQueryResult } from "@tanstack/react-query";

import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { DraftFilter, type DraftSummary, filterDrafts, makeDraftSummaries } from "@/features/dashboard/utils/draft-threads";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

const RECENT_DRAFT_COUNT: number = 5;

export interface PastDraftsView {
  readonly error: Error | null;
  readonly drafts: readonly DraftSummary[];
  readonly totalCount: number;
}

export function usePastDrafts(currentThreadId: string): PastDraftsView {
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const allDrafts: DraftSummary[] = makeDraftSummaries(threadsQuery.data ?? [], runsQuery.data ?? [], Date.now());
  const drafts: DraftSummary[] = filterDrafts(allDrafts, DraftFilter.OPEN).filter((summary: DraftSummary): boolean => summary.id !== currentThreadId);
  return { error: threadsQuery.error, drafts: drafts.slice(0, RECENT_DRAFT_COUNT), totalCount: drafts.length };
}
