import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { useGetLogs } from "@/features/dashboard/hooks/use-get-logs";
import type { LogFinder } from "@/features/dashboard/types/log-finder";
import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";
import type { RelayRoundView } from "@/features/dashboard/types/relay-round-view";
import { type RelayCard, type RelayRound, type RelaySource, makeRelayRounds, makeRelaySource, findCardRun } from "@/features/dashboard/utils/relay";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";

export type IssueRelayView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly isClosed: boolean; readonly rounds: readonly RelayRoundView[] };

export function useIssueRelay(issueNumber: number, logFinder: LogFinder): IssueRelayView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const source: RelaySource = makeRelaySource(detailQuery.data);
  const logByRunId: Map<number, LogFile> = logFinder.getLatestLogByRun(logsQuery.data?.files ?? []);

  const addLogToCard = (card: RelayCard): RelayCardView => {
    const body: string | null = source.comments.find((comment: Comment): boolean => comment.html_url === card.url)?.body ?? null;
    const runId: number | null = logFinder.findRunIdInText(body)
      ?? logFinder.findRunIdInText(card.url)
      ?? findCardRun(detailQuery.data.runs, card.role, card.time)?.id
      ?? null;
    return { card: card, log: runId === null ? null : logByRunId.get(runId) ?? null };
  };

  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    rounds: makeRelayRounds(source).map((round: RelayRound): RelayRoundView => ({ round: round.round, cards: round.cards.map(addLogToCard) })),
  };
}
