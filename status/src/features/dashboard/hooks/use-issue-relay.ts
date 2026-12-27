import { logFilesOptions } from "@/lib/github/logs";
import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import {
  type RelayCard,
  makeRelayRounds,
  makeRelaySource,
  findCardRun,
} from "@/features/dashboard/utils/relay";
import type { LogFinder, RelayCardView, RelayRoundView } from "@/features/dashboard/types";

export type IssueRelayView =
  { status: "pending" } | { status: "success"; isClosed: boolean; rounds: RelayRoundView[] };

export function useIssueRelay(issueNumber: number, logFinder: LogFinder): IssueRelayView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  const logsQuery = useQuery(logFilesOptions());
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const source = makeRelaySource(detailQuery.data);
  const logByRunId = logFinder.getLatestLogByRun(logsQuery.data?.files ?? []);

  const addLogToCard = (card: RelayCard): RelayCardView => {
    const body = source.comments.find((comment) => comment.html_url === card.url)?.body ?? null;
    const runId =
      logFinder.findRunIdInText(body) ??
      logFinder.findRunIdInText(card.url) ??
      findCardRun(detailQuery.data.runs, card.role, card.time)?.id ??
      null;
    return { card, log: runId === null ? null : (logByRunId.get(runId) ?? null) };
  };

  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    rounds: makeRelayRounds(source).map((round): RelayRoundView => ({
      round: round.round,
      cards: round.cards.map(addLogToCard),
    })),
  };
}
