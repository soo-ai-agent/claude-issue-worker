import type { JSX } from "react";

import { NoValue } from "@/components/ui/no-value";
import type { Milestone } from "@/types/github/milestone";
import { getDaysLeftText, countDaysUntil, getDueDayText } from "@/utils/time";
import styles from "./due-date.module.css";

export function DueDate({ milestone, isOpen }: { milestone: Milestone | null | undefined; isOpen: boolean }): JSX.Element {
  if (milestone === null || milestone === undefined) {
    return <NoValue />;
  }
  const days: number | null = milestone.due_on === null ? null : countDaysUntil(milestone.due_on);
  return (
    <span className={styles.due}>
      <a className="data" href={milestone.html_url}>{milestone.title}</a>
      {milestone.due_on === null ? null : <span className="data-muted">{getDueDayText(milestone.due_on)}</span>}
      {days === null || !isOpen
        ? null
        : <span className={days < 0 ? styles.overdue : "data"}>{getDaysLeftText(days)}</span>}
    </span>
  );
}
