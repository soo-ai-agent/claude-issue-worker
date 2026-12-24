import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { TimelineList } from "@/features/dashboard/components/timeline-list";
import type { IssueCard } from "@/features/dashboard/types/stage";
import { stageOfDetail } from "@/features/dashboard/utils/stage";
import { issueTimelineEvents, timelineDays } from "@/features/dashboard/utils/timeline-events";
import type { IssueDetail } from "@/types/dashboard";

export function IssueTimelineRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const card: IssueCard = { issue: detail.issue, pullRequest: detail.pullRequest, state: stageOfDetail(detail) };
  return (
    <Section
      card={false}
      divided
      hideTitle
      title="타임라인"
      description="이 이슈에서 사람과 Claude 가 한 일을 시간 순서로 보여 줘요. 점에 마우스를 올리면 자세히 나오고, 숫자가 적힌 점은 누르면 목록이 나와요."
    >
      <TimelineList days={timelineDays(issueTimelineEvents(detail))} cards={[card]} />
    </Section>
  );
}
