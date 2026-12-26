import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { CommitItem } from "@/features/dashboard/components/commit-item";
import { TaskState } from "@/features/dashboard/types/task-state";
import type { WorkTask } from "@/features/dashboard/types/work-task";
import type { Commit } from "@/types/github/commit";
import styles from "@/features/dashboard/components/work-round-section.module.css";

const TASK_STATE_TEXT: Record<TaskState, string> = {
  [TaskState.DONE]: "끝남",
  [TaskState.DOING]: "하는 중",
  [TaskState.TODO]: "아직",
};

/** 할 일 하나와 그 할 일의 커밋입니다. */
export function WorkTaskItem({ task, issueNumber }: { readonly task: WorkTask; readonly issueNumber: number }): JSX.Element {
  return (
    <li className={styles.task} data-state={task.state}>
      <div className={styles.taskTitle}>
        <span className={styles.taskNumber}>{task.number}</span>
        <div className={styles.taskText}><MarkdownView text={task.text} inline /></div>
        <span className={styles.taskState}>{TASK_STATE_TEXT[task.state]}</span>
      </div>
      {task.commits.map((commit: Commit): JSX.Element => <CommitItem key={commit.sha} commit={commit} issueNumber={issueNumber} />)}
    </li>
  );
}
