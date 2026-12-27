import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { useGetLogs } from "@/features/dashboard/hooks/use-get-logs";
import type { LogFinder } from "@/features/dashboard/types/log-finder";
import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";
import type { RelayRoundView } from "@/features/dashboard/types/relay-round-view";
import { type RelayCard, makeRelayRounds, makeRelaySource, findCardRun } from "@/features/dashboard/utils/relay";
export type IssueRelayView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly isClosed: boolean; readonly rounds: readonly RelayRoundView[] };

export function useIssueRelay(issueNumber: number, logFinder: LogFinder): IssueRelayView {
  const detailQuery = useGetIssueDetail(issueNumber);
  const logsQuery = useGetLogs();
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const source = makeRelaySource(detailQuery.data);
  const logByRunId = logFinder.getLatestLogByRun(logsQuery.data?.files ?? []);

  const addLogToCard = (card: RelayCard): RelayCardView => {
    const body = source.comments.find((comment) => comment.html_url === card.url)?.body ?? null;
    const runId = logFinder.findRunIdInText(body)
      ?? logFinder.findRunIdInText(card.url)
      ?? findCardRun(detailQuery.data.runs, card.role, card.time)?.id
      ?? null;
    return { card: card, log: runId === null ? null : logByRunId.get(runId) ?? null };
  };

  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    rounds: makeRelayRounds(source).map((round): RelayRoundView => ({ round: round.round, cards: round.cards.map(addLogToCard) })),
  };
}
