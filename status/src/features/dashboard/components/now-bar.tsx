import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { issuePath } from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { type NowLine, nowLines } from "@/features/dashboard/utils/now";
import type { IssueCard } from "@/features/dashboard/types/stage";
import { ACTIVE_STAGES, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import styles from "@styles/features/dashboard/components/now-bar.module.css";

// ponytail: 줄이 많아도 세 줄만 보이고 나머지는 이슈 화면으로 보낸다
const MAX_LINES: number = 3;

/**
 * 모든 화면 위에 엔진이 지금 무엇을 하는지 보여 줘요. 보드를 못 읽으면(토큰 없음 등) 그리지 않아요.
 *
 * @param skipActive - 처리 중(일꾼, 테스터, 리뷰어) 이슈 줄을 빼요. 홈은 그 이슈를 카드로 더 자세히 보여 주므로 켜요.
 */
export function NowBar({ skipActive = false }: { skipActive?: boolean }): JSX.Element | null {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (!boardQuery.isSuccess) {
    return null;
  }
  const cards: IssueCard[] = createCards(boardQuery.data);
  const activeNumbers: ReadonlySet<number> = new Set(
    cards.filter((card: IssueCard) => ACTIVE_STAGES.includes(card.state.stage)).map((card: IssueCard) => card.issue.number),
  );
  const lines: NowLine[] = nowLines(cards, boardQuery.data.runs)
    .filter((line: NowLine) => !skipActive || line.issueNumber === null || !activeNumbers.has(line.issueNumber));
  if (lines.length === 0) {
    return null;
  }
  return (
    <section className={styles.bar} aria-label="지금" aria-live="polite">
      <strong className={styles.title}>지금</strong>
      <ul className={styles.lines}>
        {lines.slice(0, MAX_LINES).map((line: NowLine) => (
          <li key={line.issueNumber ?? "idle"} className={styles.line}>
            <StatusBadge tone={line.tone} label={line.label} />
            {line.issueNumber === null
              ? (
                <span>
                  {line.text}
                  {line.lastRun === null ? null : <> 마지막 실행: {line.lastRun.map((part: string, index: number) => <span key={part}>{index === 0 ? null : " · "}<span className="data">{part}</span></span>)}</>}
                </span>
              )
              : <Link to={issuePath(line.issueNumber, "overview")}>{line.text}</Link>}
          </li>
        ))}
        {lines.length > MAX_LINES ? <li className={styles.more}>그 밖에 {lines.length - MAX_LINES}개 더 있어요.</li> : null}
      </ul>
    </section>
  );
}
