// 이슈의 「역할별」 탭. 착수부터 병합까지 역할마다 무엇을 하고 어떻게 넘겼는지 회차별로 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { getLogPath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue/issue-relay.module.css";
import { findCardRun, makeRelayRounds, makeRelaySource } from "@/features/dashboard/utils/relay";
import {
  RELAY_STATUS_TEXT,
  type RelayCard,
  RelayStatus,
} from "@/features/dashboard/utils/relay-card";
import { MODULE_TEXT } from "@/features/dashboard/utils/stage";
import { makeLatestLogMap, readRunId } from "@/features/logs/utils/logs";
import { issueDetailOptions } from "@/lib/github/issue";
import { logFilesOptions } from "@/lib/github/logs";
import type { Comment, WorkflowRun } from "@/types/github";
import { type LogFile, StatusTone } from "@/types/shared";
import { getRunKey } from "@/utils/log-file";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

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

export function IssueRelayRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  const { data: logs } = useQuery(logFilesOptions());
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  const source = makeRelaySource(detail);
  const rounds = makeRelayRounds(source);
  const logByRunId = makeLatestLogMap(logs?.files ?? []);

  return (
    <Section
      card={false}
      divided
      title="역할별 처리 기록"
      description="역할마다 한 일과 넘긴 곳을 회차별로 보여요. 실패나 수정 요청이 나오면 다음 회차로 넘어가요."
    >
      {rounds.length === 0 && (
        <EmptyState
          title={isClosed ? "착수 없이 닫힌 이슈예요." : "아직 착수하지 않았어요."}
          description={isClosed ? undefined : "Claude 가 일을 시작하면 기록이 쌓여요."}
        />
      )}
      {rounds.map(({ round, cards }) => (
        <div key={round} className={styles.round}>
          <h4>{round}회차</h4>
          <ol className={styles.relay}>
            {cards.map((card) => {
              const runId = findRunId(card, source.comments, detail.runs);
              const log = runId === undefined ? undefined : logByRunId.get(runId);
              return <RoleCard key={card.role} card={card} round={round} log={log} />;
            })}
          </ol>
        </div>
      ))}
    </Section>
  );
}

// 카드를 남긴 GitHub Actions 실행의 번호. 코멘트의 글, 코멘트의 주소, 실행한 때 차례로 찾는다
function findRunId(card: RelayCard, comments: Comment[], runs: WorkflowRun[]): number | undefined {
  const comment = comments.find((candidate) => candidate.html_url === card.url);
  const runIdInText = readRunId(comment?.body ?? null) ?? readRunId(card.url);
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

// 한 회차에서 한 역할이 한 일
function RoleCard({ card, round, log }: RoleCardProps) {
  const roleName = MODULE_TEXT[card.role];
  const hasFooter = card.time !== null || card.url !== null || log !== undefined;
  return (
    <li className={styles.card} data-status={card.status}>
      <div className={styles.head}>
        <strong>{roleName}</strong>
        <StatusBadge tone={TONE_BY_STATUS[card.status]} label={RELAY_STATUS_TEXT[card.status]} />
      </div>
      <p className={styles.caption}>무엇을 처리했나</p>
      {card.doneLines.map((line) => (
        <p key={line.text} className={line.isData ? `data ${styles.line}` : styles.line}>
          {line.text}
        </p>
      ))}
      <p className={styles.caption}>어떻게 넘겼나</p>
      <p className={styles.line}>{card.nextStepText}</p>
      {hasFooter && (
        <p className={styles.foot}>
          {card.time !== null && (
            <time className="data-muted" dateTime={card.time} title={getFullTimeText(card.time)}>
              {getShortTimeText(card.time)}
            </time>
          )}
          <span className={styles.links}>
            {log !== undefined && (
              <Link
                to={getLogPath(log.role, getRunKey(log))}
                aria-label={`${round}회차 ${roleName} 로그`}
              >
                로그
              </Link>
            )}
            {card.url !== null && (
              <a href={card.url} aria-label={`${round}회차 ${roleName} 원본 보기`}>
                원본 보기
              </a>
            )}
          </span>
        </p>
      )}
    </li>
  );
}
