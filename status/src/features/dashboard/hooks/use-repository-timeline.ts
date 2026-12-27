import { timelineOptions } from "@/features/dashboard/api/timeline";
import { useQuery } from "@tanstack/react-query";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import {
  makeRepositoryTimelineEvents,
  groupEventsByDay,
} from "@/features/dashboard/utils/timeline-events";
import type { IssueCard, TimelineDay } from "@/features/dashboard/types";

export type RepositoryTimelineView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; isRefetchError: boolean; days: TimelineDay[]; cards: IssueCard[] };

export function useRepositoryTimeline(): RepositoryTimelineView {
  const timelineQuery = useQuery(timelineOptions());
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
