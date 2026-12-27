import { Section } from "@/components/ui/section";
import { TimelineList } from "@/features/dashboard/components/timeline/timeline-list";
import { useIssueTimeline } from "@/features/dashboard/hooks/use-issue-timeline";

export function IssueTimeline({ issueNumber }: { issueNumber: number }) {
  const view = useIssueTimeline(issueNumber);
  if (view.status === "pending") {
    return null;
  }
  return (
    <Section
      card={false}
      divided
      hideTitle
      title="타임라인"
      description="점을 가리키면 자세히, 숫자가 적힌 점을 누르면 목록이 나와요."
    >
      <TimelineList days={view.days} cards={view.cards} />
    </Section>
  );
}
