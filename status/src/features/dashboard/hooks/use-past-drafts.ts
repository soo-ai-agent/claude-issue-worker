import type { UseQueryResult } from "@tanstack/react-query";

import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { useGetWorkspaceRuns } from "@/features/dashboard/hooks/use-get-workspace-runs";
import { DraftFilter, type DraftSummary, filterDrafts, summarizeDrafts } from "@/features/dashboard/utils/draft-threads";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";

const RECENT_DRAFTS: number = 5;

export interface PastDraftsView {
  readonly error: Error | null;
  // 최근 것부터 몇 개만. 읽는 동안에는 비어 있다
  readonly drafts: readonly DraftSummary[];
  // 이어 할 대화의 전체 수
  readonly count: number;
}

/** 아직 이슈로 만들지 않은 다른 초안 대화 가운데 최근 것입니다. */
export function usePastDrafts(currentThreadId: string): PastDraftsView {
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<readonly WorkflowRun[], Error> = useGetWorkspaceRuns();
  const drafts: DraftSummary[] = filterDrafts(summarizeDrafts(threadsQuery.data ?? [], runsQuery.data ?? [], Date.now()), DraftFilter.OPEN)
    .filter((summary: DraftSummary): boolean => summary.id !== currentThreadId);
  return { error: threadsQuery.error, drafts: drafts.slice(0, RECENT_DRAFTS), count: drafts.length };
}
