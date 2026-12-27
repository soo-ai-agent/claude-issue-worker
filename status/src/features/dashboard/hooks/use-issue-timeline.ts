import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";
import { getDetailStage } from "@/features/dashboard/utils/stage";
import { makeIssueTimelineEvents, groupEventsByDay } from "@/features/dashboard/utils/timeline-events";
export type IssueTimelineView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly days: readonly TimelineDay[]; readonly cards: readonly IssueCard[] };

export function useIssueTimeline(issueNumber: number): IssueTimelineView {
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const card: IssueCard = { issue: detailQuery.data.issue, pullRequest: detailQuery.data.pullRequest, state: getDetailStage(detailQuery.data) };
  return { status: "success", days: groupEventsByDay(makeIssueTimelineEvents(detailQuery.data)), cards: [card] };
}
