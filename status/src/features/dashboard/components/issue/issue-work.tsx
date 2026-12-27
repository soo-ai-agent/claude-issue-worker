import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { WorkRoundSection } from "@/features/dashboard/components/work-round-section";
import { useIssueWork } from "@/features/dashboard/hooks/use-issue-work";

export function IssueWork({ issueNumber }: { readonly issueNumber: number }) {
  const view = useIssueWork(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  return (
    <Section card={false} divided title="할 일과 커밋">
      {view.rounds.length === 0
        ? (
          <EmptyState
            title={view.isClosed ? "작업 기록 없이 닫힌 이슈예요." : "아직 작업 기록이 없어요."}
            description={view.isClosed ? undefined : "일꾼이 첫 커밋을 올리면 쌓여요."}
          />
        )
        : null}
      {view.rounds.map((round) => <WorkRoundSection key={round.round} round={round} issueNumber={issueNumber} />)}
    </Section>
  );
}
