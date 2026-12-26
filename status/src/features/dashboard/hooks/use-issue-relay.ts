import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { useGetLogs } from "@/features/dashboard/hooks/use-get-logs";
import type { LogFinder } from "@/features/dashboard/types/log-finder";
import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";
import type { RelayRoundView } from "@/features/dashboard/types/relay-round-view";
import { type RelayCard, type RelayRound, type RelaySource, relayRounds, relaySourceOfDetail, runOfCard } from "@/features/dashboard/utils/relay";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueRelayView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly isClosed: boolean; readonly rounds: readonly RelayRoundView[] };

export function useIssueRelay(issueNumber: number, logFinder: LogFinder): IssueRelayView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  // 로그 목록은 보조 조회다. 못 읽으면 로그 링크 없이 그린다
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const source: RelaySource = relaySourceOfDetail(detailQuery.data);
  const logs: Map<number, LogFile> = logFinder.latestLogByRun(logsQuery.data?.files ?? []);

  // 카드의 실행 id 는 원본 코멘트의 <!-- claude-run:ID --> 나 실행 주소에서 읽는다. 둘 다 없으면 로그 링크도 없다
  const withLog = (card: RelayCard): RelayCardView => {
    const body: string | null = source.comments.find((comment: Comment): boolean => comment.html_url === card.url)?.body ?? null;
    const runId: number | null = logFinder.runIdOf(body) ?? logFinder.runIdOf(card.url) ?? runOfCard(detailQuery.data.runs, card.role, card.at)?.id ?? null;
    return { card: card, log: runId === null ? null : logs.get(runId) ?? null };
  };

  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    rounds: relayRounds(source).map((round: RelayRound): RelayRoundView => ({ round: round.round, cards: round.cards.map(withLog) })),
  };
}
