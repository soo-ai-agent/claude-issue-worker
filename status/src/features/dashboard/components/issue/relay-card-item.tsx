import type { JSX } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { logPath } from "@/config/paths";
import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";
import { RELAY_STATUS_TEXT, type RelayLine, RelayStatus } from "@/features/dashboard/utils/relay";
import { MODULE_TEXT } from "@/features/dashboard/utils/stage";
import { StatusTone } from "@/types/status-tone";
import { runKeyOf } from "@/utils/log-file";
import { fullTimeText, shortTimeText } from "@/utils/time";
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

/** 한 회차에서 역할 하나가 처리한 일을 카드로 그립니다. */
export function RelayCardItem({ item, round }: { readonly item: RelayCardView; readonly round: number }): JSX.Element {
  return (
    <li className={styles.card} data-status={item.card.status}>
      <div className={styles.head}>
        <strong>{MODULE_TEXT[item.card.role]}</strong>
        <StatusBadge tone={TONE_BY_STATUS[item.card.status]} label={RELAY_STATUS_TEXT[item.card.status]} />
      </div>
      <p className={styles.caption}>무엇을 처리했나</p>
      {/* 전역 data 클래스(데이터 색)와 모듈 클래스를 함께 쓴다. 한 클래스로 합치면 색 규칙의 순서가 달라져 화면이 바뀐다 */}
      {item.card.did.map((line: RelayLine): JSX.Element => <p key={line.text} className={line.isData ? `data ${styles.line}` : styles.line}>{line.text}</p>)}
      <p className={styles.caption}>어떻게 넘겼나</p>
      <p className={styles.line}>{item.card.handoff}</p>
      {item.card.at === null && item.card.url === null && item.log === null
        ? null
        : (
          <p className={styles.foot}>
            {item.card.at === null ? null : <time className="data-muted" dateTime={item.card.at} title={fullTimeText(item.card.at)}>{shortTimeText(item.card.at)}</time>}
            <span className={styles.links}>
              {item.log === null ? null : <Link to={logPath(item.log.role, runKeyOf(item.log))} aria-label={`${round}회차 ${MODULE_TEXT[item.card.role]} 로그`}>로그</Link>}
              {item.card.url === null ? null : <a href={item.card.url} aria-label={`${round}회차 ${MODULE_TEXT[item.card.role]} 원본 보기`}>원본 보기</a>}
            </span>
          </p>
        )}
    </li>
  );
}
