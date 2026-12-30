// 이슈의 「타임라인」 탭. 이 이슈에서 일어난 일을 시간 차례로 표에 그리고, 아래에 날짜마다 글로 적는다
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { TimelineEventList } from "@/features/dashboard/components/timeline/timeline-event-list";
import { TimelineList } from "@/features/dashboard/components/timeline/timeline-list";
import styles from "@/features/dashboard/components/timeline/timeline-list.module.css";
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
      description="이 이슈에서 일어난 일을 시간 차례로 보여요. 점을 가리키면 자세히 나오고, 아래 목록에서 글로 읽을 수 있어요."
    >
      <TimelineList days={days} cards={[card]} />
      <div className={styles.days}>
        {days.map((day) => (
          <Section key={day.day} card={false} headingLevel={4} title={day.day}>
            <TimelineEventList events={day.events} />
          </Section>
        ))}
      </div>
    </Section>
  );
}
