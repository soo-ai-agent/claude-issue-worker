import type { JSX } from "react";
import { NoValue } from "@/components/ui/no-value";
import { countDaysUntil, getDaysLeftText, getDueDayText } from "@/utils/time";
import styles from "./due-date.module.css";
import type { Milestone } from "@/types/github/milestone";
import baseStyles from "@/components/ui/base.module.css";

interface DueDateProps {
  milestone: Milestone | null | undefined;
  isOpen: boolean;
}

export function DueDate({ milestone, isOpen }: DueDateProps): JSX.Element {
  if (milestone === null || milestone === undefined) {
    return <NoValue />;
  }
  return (
    <span className={styles.due}>
      <a className={baseStyles.data} href={milestone.html_url}>
        {milestone.title}
      </a>
      {milestone.due_on !== null ? <DueDay dueOn={milestone.due_on} isOpen={isOpen} /> : <></>}
    </span>
  );
}

function DueDay({ dueOn, isOpen }: { dueOn: string; isOpen: boolean }): JSX.Element {
  const daysLeft: number = countDaysUntil(dueOn);
  return (
    <>
      <span className={baseStyles.dataMuted}>{getDueDayText(dueOn)}</span>
      {isOpen ? <span className={daysLeft < 0 ? styles.overdue : baseStyles.data}>{getDaysLeftText(daysLeft)}</span> : <></>}
    </>
  );
}
