import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { CommitItem } from "@/features/dashboard/components/commit-item";
import { TaskState, type WorkRound, type WorkTask } from "@/features/dashboard/types/work-round";
import type { Commit } from "@/types/github";
import styles from "@styles/features/dashboard/components/work-round-section.module.css";

const TASK_STATE_TEXT: Record<TaskState, string> = {
  [TaskState.DONE]: "끝남",
  [TaskState.DOING]: "하는 중",
  [TaskState.TODO]: "아직",
};

function CommitList({ commits }: { commits: readonly Commit[] }): JSX.Element {
  return (
    <>
      {commits.map((commit: Commit) => <CommitItem key={commit.sha} commit={commit} />)}
    </>
  );
}

function TaskItem({ task }: { task: WorkTask }): JSX.Element {
  return (
    <li className={styles.task} data-state={task.state}>
      <div className={styles.taskTitle}>
        <span className={styles.taskNumber}>{task.number}</span>
        <div className={styles.taskText}><MarkdownView text={task.text} inline /></div>
        <span className={styles.taskState}>{TASK_STATE_TEXT[task.state]}</span>
      </div>
      <CommitList commits={task.commits} />
    </li>
  );
}

// 회차와 할 일 수는 데이터라 데이터 색, 「회차」「할 일」은 문구 색
function roundTitle(round: WorkRound): JSX.Element {
  if (round.tasks.length === 0) {
    return <><span className="data">{round.round}</span>회차</>;
  }
  const doneTasks: WorkTask[] = round.tasks.filter((task: WorkTask) => task.state === TaskState.DONE);
  return <><span className="data">{round.round}</span>회차 · 할 일 <span className="data">{doneTasks.length}/{round.tasks.length}</span></>;
}

export function WorkRoundSection({ round }: { round: WorkRound }): JSX.Element {
  return (
    <section className={styles.round}>
      <h4>{roundTitle(round)}</h4>
      <ol className={styles.tasks}>
        {round.tasks.map((task: WorkTask) => <TaskItem key={task.number} task={task} />)}
      </ol>
      {round.otherCommits.length > 0 ? <h5>할 일에 묶이지 않은 커밋</h5> : null}
      <CommitList commits={round.otherCommits} />
    </section>
  );
}
