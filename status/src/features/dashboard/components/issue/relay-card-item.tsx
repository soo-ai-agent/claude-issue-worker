import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { getLogPath } from "@/config/paths";
import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";
import { RELAY_STATUS_TEXT, RelayStatus } from "@/features/dashboard/utils/relay";
import { MODULE_TEXT } from "@/features/dashboard/utils/stage";
import { StatusTone } from "@/types/status-tone";
import { getRunKey } from "@/utils/log-file";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "@/features/dashboard/components/issue/issue-relay.module.css";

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

export function RelayCardItem({ item, round }: { item: RelayCardView; round: number }) {
  const { card, log } = item;
  const roleName = MODULE_TEXT[card.role];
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
      {card.time === null && card.url === null && log === null ? null : (
        <p className={styles.foot}>
          {card.time === null ? null : (
            <time className="data-muted" dateTime={card.time} title={getFullTimeText(card.time)}>
              {getShortTimeText(card.time)}
            </time>
          )}
          <span className={styles.links}>
            {log === null ? null : (
              <Link
                to={getLogPath(log.role, getRunKey(log))}
                aria-label={`${round}회차 ${roleName} 로그`}
              >
                로그
              </Link>
            )}
            {card.url === null ? null : (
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
