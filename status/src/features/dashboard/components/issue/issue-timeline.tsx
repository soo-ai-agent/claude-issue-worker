import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { TimelineList } from "@/features/dashboard/components/timeline/timeline-list";
import { type IssueTimelineView, useIssueTimeline } from "@/features/dashboard/hooks/use-issue-timeline";

export function IssueTimeline({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueTimelineView = useIssueTimeline(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  return (
    <Section card={false} divided hideTitle title="타임라인" description="점을 가리키면 자세히, 숫자가 적힌 점을 누르면 목록이 나와요.">
      <TimelineList days={view.days} cards={view.cards} />
    </Section>
  );
}
