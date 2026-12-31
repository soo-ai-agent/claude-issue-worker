import type { JSX } from "react";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TimeText } from "@/components/ui/time-text";
import { getLogPath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue/issue-relay.module.css";
import { findCardRun, makeRelayRounds, makeRelaySource, type RelayRound, type RelaySource } from "@/features/dashboard/utils/relay";
import { RELAY_STATUS_TEXT, type RelayCard, RelayStatus, type RelayLine } from "@/features/dashboard/utils/relay-card";
import { ROLE_TEXT } from "@/features/dashboard/utils/stage";
import { makeLatestLogMap, readRunId } from "@/features/logs/utils/logs";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { IssueDetail } from "@/types/issue-detail";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import { StatusTone } from "@/types/status-tone";
import { getRunKey } from "@/utils/log-file";
import baseStyles from "@/components/ui/base.module.css";
import { useGetLogFiles } from "@/hooks/use-get-log-files";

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
  const { data: logs }: UseQueryResult<LogList, Error> = useGetLogFiles();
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
                const runId: number | undefined = findRunId(card, source.comments, detail.runs);
                const log: LogFile | undefined = runId === undefined ? undefined : logByRunId.get(runId);
                return <RoleCard key={card.role} card={card} round={round} log={log} />;
              })}
            </ol>
          </div>
        ),
      )}
    </Section>
  );
}

function findRunId(card: RelayCard, comments: readonly Comment[], runs: readonly WorkflowRun[]): number | undefined {
  const comment: Comment | undefined = comments.find((candidate: Comment): boolean => candidate.html_url === card.url);
  const runIdInText: number | null = readRunId(comment?.body ?? null) ?? readRunId(card.url);
  if (runIdInText !== null) {
    return runIdInText;
  }
  return findCardRun(runs, card.role, card.time)?.id;
}

interface RoleCardProps {
  card: RelayCard;
  round: number;
  log: LogFile | undefined;
}

function RoleCard({ card, round, log }: RoleCardProps): JSX.Element {
  const roleName: string = ROLE_TEXT[card.role];
  const hasFooter: boolean = card.time !== null || card.url !== null || log !== undefined;
  return (
    <li className={styles.card} data-status={card.status}>
      <div className={styles.head}>
        <strong>{roleName}</strong>
        <StatusBadge tone={TONE_BY_STATUS[card.status]} label={RELAY_STATUS_TEXT[card.status]} />
      </div>
      <p className={styles.caption}>무엇을 처리했나</p>
      {card.doneLines.map(
        (line: RelayLine): JSX.Element => (
          <p key={line.text} className={line.isFromRecord ? `${baseStyles.data} ${styles.line}` : styles.line}>
            {line.text}
          </p>
        ),
      )}
      <p className={styles.caption}>어떻게 넘겼나</p>
      <p className={styles.line}>{card.nextStepText}</p>
      {hasFooter ? (
        <p className={styles.foot}>
          {card.time !== null ? <TimeText className={baseStyles.dataMuted} time={card.time} /> : <></>}
          <span className={styles.links}>
            {log !== undefined ? (
              <Link to={getLogPath(log.role, getRunKey(log))} aria-label={`${round}회차 ${roleName} 로그`}>
                로그
              </Link>
            ) : (
              <></>
            )}
            {card.url !== null ? (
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
