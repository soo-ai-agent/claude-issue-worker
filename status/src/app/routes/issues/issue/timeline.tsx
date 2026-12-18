import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { TimelineList } from "@/features/dashboard/components/timeline-list";
import type { IssueCard } from "@/features/dashboard/types/stage";
import { stageOfDetail } from "@/features/dashboard/utils/stage";
import { issueTimelineEvents, timelineDays } from "@/features/dashboard/utils/timeline-events";
import type { IssueDetail } from "@/types/dashboard";

export function IssueTimelineRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const card: IssueCard = { issue: detail.issue, pullRequest: detail.pullRequest, state: stageOfDetail(detail) };
  return <TimelineList days={timelineDays(issueTimelineEvents(detail))} cards={[card]} />;
}
