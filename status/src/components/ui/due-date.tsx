import type { JSX } from "react";

import { NoValue } from "@/components/ui/no-value";
import type { Milestone } from "@/types/github";
import { dDayText, daysUntil, dueDayText } from "@/utils/time";
import styles from "@styles/components/ui/due-date.module.css";

/**
 * 이슈가 속한 마일스톤과 마감일입니다. 열린 이슈만 남은 날을 붙이고, 지났으면 위험 색으로 씁니다.
 *
 * 예: `<DueDate milestone={issue.milestone} isOpen={issue.state === "open"} />`
 */
export function DueDate({ milestone, isOpen }: { milestone: Milestone | null | undefined; isOpen: boolean }): JSX.Element {
  if (milestone === null || milestone === undefined) {
    return <NoValue />;
  }
  const days: number | null = milestone.due_on === null ? null : daysUntil(milestone.due_on);
  return (
    <span className={styles.due}>
      <a className="data" href={milestone.html_url}>{milestone.title}</a>
      {milestone.due_on === null ? null : <span className="data-muted">{dueDayText(milestone.due_on)}</span>}
      {days === null || !isOpen
        ? null
        : <span className={days < 0 ? styles.overdue : "data"}>{dDayText(days)}</span>}
    </span>
  );
}
