import type { JSX } from "react";
import { Link, useOutletContext } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { logPath } from "@/config/dashboard";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import type { LogFile } from "@/features/logs/types/logs";
import { latestLogByRun, runIdOf, runKeyOf } from "@/features/logs/utils/logs";
import {
  RELAY_STATUS_TEXT, type RelayCard, type RelayLine, type RelayRound, RelayStatus, relayRounds, relaySourceOfDetail, runOfCard,
} from "@/features/dashboard/utils/relay";
import { MODULE_TEXT } from "@/features/dashboard/utils/stage";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/app/routes/issues/issue/relay.module.css";

const TONE_BY_STATUS: Record<RelayStatus, StatusTone> = {
  [RelayStatus.PASSED]: StatusTone.OK,
  [RelayStatus.FAILED]: StatusTone.FAILED,
  [RelayStatus.CHANGES]: StatusTone.WAITING,
  [RelayStatus.RUNNING]: StatusTone.RUNNING,
  [RelayStatus.HALTED]: StatusTone.FAILED,
  [RelayStatus.SKIPPED]: StatusTone.IDLE,
  [RelayStatus.DONE]: StatusTone.DONE,
  [RelayStatus.WAITING]: StatusTone.WAITING,
};

function RelayCardItem({ card, round, log }: { card: RelayCard; round: number; log: LogFile | undefined }): JSX.Element {
  return (
    <li className={styles.card} data-status={card.status}>
      <div className={styles.head}>
        <strong>{MODULE_TEXT[card.role]}</strong>
        <StatusBadge tone={TONE_BY_STATUS[card.status]} label={RELAY_STATUS_TEXT[card.status]} />
      </div>
      <p className={styles.caption}>무엇을 처리했나</p>
      {card.did.map((line: RelayLine) => <p key={line.text} className={line.isData ? `data ${styles.line}` : styles.line}>{line.text}</p>)}
      <p className={styles.caption}>어떻게 넘겼나</p>
      <p className={styles.line}>{card.handoff}</p>
      {card.at === null && card.url === null && log === undefined
        ? null
        : (
          <p className={styles.foot}>
            {card.at === null ? null : <time className="data-muted" dateTime={card.at} title={fullTimeText(card.at)}>{shortTimeText(card.at)}</time>}
            <span className={styles.links}>
              {log === undefined ? null : <Link to={logPath(log.role, runKeyOf(log))} aria-label={`${round}회차 ${MODULE_TEXT[card.role]} 로그`}>로그</Link>}
              {card.url === null ? null : <a href={card.url} aria-label={`${round}회차 ${MODULE_TEXT[card.role]} 원본 보기`}>원본 보기</a>}
            </span>
          </p>
        )}
    </li>
  );
}

export function IssueRelayRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const source = relaySourceOfDetail(detail);
  const rounds: RelayRound[] = relayRounds(source);
  const logs: Map<number, LogFile> = latestLogByRun(useGetLogs().data?.files ?? []);
  // 카드의 실행 id 는 원본 코멘트의 <!-- claude-run:ID --> 나 실행 주소에서 읽는다. 둘 다 없으면 로그 링크도 없다
  const logOf = (card: RelayCard): LogFile | undefined => {
    const body: string | null = source.comments.find((comment: Comment) => comment.html_url === card.url)?.body ?? null;
    const runId: number | null = runIdOf(body) ?? runIdOf(card.url) ?? runOfCard(detail.runs, card.role, card.at)?.id ?? null;
    return runId === null ? undefined : logs.get(runId);
  };
  return (
    <Section
      card={false}
      divided
      title="역할별 처리 기록"
      description="착수, 일꾼, 테스터, 리뷰어, 자동 확인이 회차마다 무엇을 하고 누구에게 넘겼는지 보여 줘요. 실패나 수정 요청이 나오면 다음 회차로 넘어가요."
    >
      {rounds.length === 0
        ? (
          <EmptyState
            title={detail.issue.state === "closed" ? "착수 없이 닫힌 이슈예요." : "아직 착수하지 않았어요."}
            description={detail.issue.state === "closed" ? undefined : "claude 라벨이 붙고 착수하면 역할별 기록이 쌓여요."}
          />
        )
        : null}
      {rounds.map((round: RelayRound) => (
        <div key={round.round} className={styles.round}>
          <h4>{round.round}회차</h4>
          <ol className={styles.relay}>
            {round.cards.map((card: RelayCard) => <RelayCardItem key={card.role} card={card} round={round.round} log={logOf(card)} />)}
          </ol>
        </div>
      ))}
    </Section>
  );
}
