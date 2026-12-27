import { NoValue } from "@/components/ui/no-value";
import { countDaysUntil, getDaysLeftText, getDueDayText } from "@/utils/time";
import styles from "./due-date.module.css";
import type { Milestone } from "@/types/github";

interface DueDateProps {
  milestone: Milestone | null | undefined;
  isOpen: boolean;
}

// 이슈의 마일스톤 이름과 마감일. 예: v1.2 3월 5일 D-3
export function DueDate({ milestone, isOpen }: DueDateProps) {
  if (milestone === null || milestone === undefined) {
    return <NoValue />;
  }
  return (
    <span className={styles.due}>
      <a className="data" href={milestone.html_url}>
        {milestone.title}
      </a>
      {milestone.due_on !== null && <DueDay dueOn={milestone.due_on} isOpen={isOpen} />}
    </span>
  );
}

// 닫힌 이슈에는 며칠 남았는지 적지 않는다
function DueDay({ dueOn, isOpen }: { dueOn: string; isOpen: boolean }) {
  const daysLeft = countDaysUntil(dueOn);
  return (
    <>
      <span className="data-muted">{getDueDayText(dueOn)}</span>
      {isOpen && (
        <span className={daysLeft < 0 ? styles.overdue : "data"}>{getDaysLeftText(daysLeft)}</span>
      )}
    </>
  );
}
