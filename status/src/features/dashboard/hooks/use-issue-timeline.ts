import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import { getDetailStage } from "@/features/dashboard/utils/stage";
import {
  makeIssueTimelineEvents,
  groupEventsByDay,
} from "@/features/dashboard/utils/timeline-events";
import type { IssueCard, TimelineDay } from "@/features/dashboard/types";

export type IssueTimelineView =
  { status: "pending" } | { status: "success"; days: TimelineDay[]; cards: IssueCard[] };

export function useIssueTimeline(issueNumber: number): IssueTimelineView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const card: IssueCard = {
    issue: detailQuery.data.issue,
    pullRequest: detailQuery.data.pullRequest,
    state: getDetailStage(detailQuery.data),
  };
  return {
    status: "success",
    days: groupEventsByDay(makeIssueTimelineEvents(detailQuery.data)),
    cards: [card],
  };
}
