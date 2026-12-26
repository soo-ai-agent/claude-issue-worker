import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { WorkRoundSection } from "@/features/dashboard/components/work-round-section";
import { type IssueWorkView, useIssueWork } from "@/features/dashboard/hooks/use-issue-work";
import type { WorkRound } from "@/features/dashboard/types/work-round";

/** 이슈의 작업 탭입니다. 회차마다 할 일과 그 커밋을 보여 줍니다. */
export function IssueWork({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueWorkView = useIssueWork(issueNumber);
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
      {view.rounds.map((round: WorkRound): JSX.Element => <WorkRoundSection key={round.round} round={round} issueNumber={issueNumber} />)}
    </Section>
  );
}
