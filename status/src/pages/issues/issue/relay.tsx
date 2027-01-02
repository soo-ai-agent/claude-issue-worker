import type { JSX } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TimeText } from "@/components/ui/time-text";
import styles from "@/features/dashboard/components/issue/issue-relay.module.css";
import { findCardRun, makeRelayRounds, makeRelaySource, type RelayRound, type RelaySource } from "@/features/dashboard/utils/relay";
import { RELAY_STATUS_TEXT, type RelayCard, RelayStatus, type RelayLine } from "@/features/dashboard/utils/relay-card";
import { ROLE_TEXT } from "@/features/dashboard/utils/stage";
import { makeLatestLogMap, readRunId } from "@/features/logs/utils/logs";
import { logFilesOptions } from "@/lib/github/logs";
import type { Comment, WorkflowRun } from "@/types/github";
import { type IssueDetail, type LogFile, StatusTone, type LogList } from "@/types/shared";
import { getRunKey } from "@/utils/log-file";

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

export function IssueRelayRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const { data: logs }: UseQueryResult<LogList, Error> = useQuery(logFilesOptions());
  const isClosed: boolean = detail.issue.state === "closed";
  const source: RelaySource = makeRelaySource(detail);
  const rounds: RelayRound[] = makeRelayRounds(source);
  const logByRunId: Map<number, LogFile> = makeLatestLogMap(logs?.files ?? []);

  return (
    <Section card={false} divided title="역할별 처리 기록" description="역할마다 한 일과 넘긴 곳을 회차별로 보여요. 실패나 수정 요청이 나오면 다음 회차로 넘어가요.">
      {rounds.length === 0 ? (
        <EmptyState title={isClosed ? "착수 없이 닫힌 이슈예요." : "아직 착수하지 않았어요."} description={isClosed ? undefined : "Claude 가 일을 시작하면 기록이 쌓여요."} />
      ) : (
        <></>
      )}
      {rounds.map(
        ({ round, cards }: RelayRound): JSX.Element => (
          <div key={round} className={styles.round}>
            <h4>{round}회차</h4>
            <ol className={styles.relay}>
              {cards.map((card: RelayCard): JSX.Element => {
                const runId: number | null = findRunId(card, source.comments, detail.runs);
                const logPath: string = runId === null ? "" : makeLogPath(logByRunId, runId);
                return <RoleCard key={card.role} card={card} round={round} logPath={logPath} />;
              })}
            </ol>
          </div>
        ),
      )}
    </Section>
  );
}

function findRunId(card: RelayCard, comments: readonly Comment[], runs: readonly WorkflowRun[]): number | null {
  const comment: Comment | undefined = comments.find((candidate: Comment): boolean => candidate.html_url === card.url);
  const runIdInText: number | null = readRunId(comment?.body ?? "") ?? readRunId(card.url);
  if (runIdInText !== null) {
    return runIdInText;
  }
  return findCardRun(runs, card.role, card.time)?.id ?? null;
}

function makeLogPath(logByRunId: Map<number, LogFile>, runId: number): string {
  const log: LogFile | undefined = logByRunId.get(runId);
  return log === undefined ? "" : `/logs/${log.role}/${getRunKey(log)}`;
}

interface RoleCardProps {
  card: RelayCard;
  round: number;
  logPath: string;
}

function RoleCard({ card, round, logPath }: RoleCardProps): JSX.Element {
  const roleName: string = ROLE_TEXT[card.role];
  const hasFooter: boolean = card.time !== "" || card.url !== "" || logPath !== "";
  return (
    <li className={styles.card} data-status={card.status}>
      <div className={styles.head}>
        <strong>{roleName}</strong>
        <StatusBadge tone={TONE_BY_STATUS[card.status]} label={RELAY_STATUS_TEXT[card.status]} />
      </div>
      <p className={styles.caption}>무엇을 처리했나</p>
      {card.doneLines.map(
        (line: RelayLine): JSX.Element => (
          <p key={line.text} className={line.isFromRecord ? `data ${styles.line}` : styles.line}>
            {line.text}
          </p>
        ),
      )}
      <p className={styles.caption}>어떻게 넘겼나</p>
      <p className={styles.line}>{card.nextStepText}</p>
      {hasFooter ? (
        <p className={styles.foot}>
          {card.time !== "" ? <TimeText className="data-muted" time={card.time} /> : <></>}
          <span className={styles.links}>
            {logPath !== "" ? (
              <Link to={logPath} aria-label={`${round}회차 ${roleName} 로그`}>
                로그
              </Link>
            ) : (
              <></>
            )}
            {card.url !== "" ? (
              <a href={card.url} aria-label={`${round}회차 ${roleName} 원본 보기`}>
                원본 보기
              </a>
            ) : (
              <></>
            )}
          </span>
        </p>
      ) : (
        <></>
      )}
    </li>
  );
}
