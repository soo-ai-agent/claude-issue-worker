import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { TimelineDay } from "@/features/dashboard/types/timeline-day";
import { stageOfDetail } from "@/features/dashboard/utils/stage";
import { issueTimelineEvents, timelineDays } from "@/features/dashboard/utils/timeline-events";
import type { IssueDetail } from "@/types/issue-detail";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueTimelineView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly days: readonly TimelineDay[]; readonly cards: readonly IssueCard[] };

export function useIssueTimeline(issueNumber: number): IssueTimelineView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const card: IssueCard = { issue: detailQuery.data.issue, pullRequest: detailQuery.data.pullRequest, state: stageOfDetail(detailQuery.data) };
  return { status: "success", days: timelineDays(issueTimelineEvents(detailQuery.data)), cards: [card] };
}
