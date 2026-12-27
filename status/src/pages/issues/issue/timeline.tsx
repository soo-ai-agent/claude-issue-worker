// 이슈의 「타임라인」 탭. 이 이슈에서 일어난 일을 시간 차례로 그린다
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { TimelineList } from "@/features/dashboard/components/timeline/timeline-list";
import { getDetailStage } from "@/features/dashboard/utils/stage";
import {
  groupEventsByDay,
  makeIssueTimelineEvents,
} from "@/features/dashboard/utils/timeline-events";
import { issueDetailOptions } from "@/lib/github/issue";

export function IssueTimelineRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const days = groupEventsByDay(makeIssueTimelineEvents(detail));
  const card = {
    issue: detail.issue,
    pullRequest: detail.pullRequest,
    state: getDetailStage(detail),
  };
  return (
    <Section
      card={false}
      divided
      hideTitle
      title="타임라인"
      description="점을 가리키면 자세히, 숫자가 적힌 점을 누르면 목록이 나와요."
    >
      <TimelineList days={days} cards={[card]} />
    </Section>
  );
}
