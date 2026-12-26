import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { RelayRound } from "@/features/dashboard/components/issue/relay-round";
import { type IssueRelayView, useIssueRelay } from "@/features/dashboard/hooks/use-issue-relay";
import type { LogFinder } from "@/features/dashboard/types/log-finder";
import type { RelayRoundView } from "@/features/dashboard/types/relay-round-view";

/** 이슈의 역할별 탭입니다. 회차마다 역할이 무엇을 처리하고 어떻게 넘겼는지 보여 줍니다. */
export function IssueRelay({ issueNumber, logFinder }: { readonly issueNumber: number; readonly logFinder: LogFinder }): JSX.Element {
  const view: IssueRelayView = useIssueRelay(issueNumber, logFinder);
  if (view.status === "pending") {
    return <></>;
  }
  return (
    <Section card={false} divided title="역할별 처리 기록" description="실패나 수정 요청이 나오면 다음 회차로 넘어가요.">
      {view.rounds.length === 0
        ? (
          <EmptyState
            title={view.isClosed ? "착수 없이 닫힌 이슈예요." : "아직 착수하지 않았어요."}
            description={view.isClosed ? undefined : "Claude 가 일을 시작하면 기록이 쌓여요."}
          />
        )
        : null}
      {view.rounds.map((round: RelayRoundView): JSX.Element => <RelayRound key={round.round} round={round} />)}
    </Section>
  );
}
