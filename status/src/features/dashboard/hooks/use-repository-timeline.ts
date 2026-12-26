import type { UseQueryResult } from "@tanstack/react-query";

import { useGetTimeline } from "@/features/dashboard/hooks/use-get-timeline";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { makeRepositoryTimelineEvents, groupEventsByDay } from "@/features/dashboard/utils/timeline-events";
import type { TimelineSource } from "@/types/timeline-source";

export type RepositoryTimelineView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly isRefetchError: boolean; readonly days: readonly TimelineDay[]; readonly cards: readonly IssueCard[] };

export function useRepositoryTimeline(): RepositoryTimelineView {
  const timelineQuery: UseQueryResult<TimelineSource, Error> = useGetTimeline();
  if (timelineQuery.isPending) {
    return { status: "pending" };
  }
  if (timelineQuery.isLoadingError) {
    return { status: "error", error: timelineQuery.error };
  }
  return {
    status: "success",
    isRefetchError: timelineQuery.isRefetchError,
    days: groupEventsByDay(makeRepositoryTimelineEvents(timelineQuery.data)),
    cards: makeIssueCards(timelineQuery.data.board),
  };
}
