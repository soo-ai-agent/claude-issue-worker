import type { JSX } from "react";

import { CommitItem } from "@/features/dashboard/components/commit-item";
import { WorkTaskItem } from "@/features/dashboard/components/work-task-item";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import type { WorkTask } from "@/features/dashboard/types/work-task";
import { doneTaskCount } from "@/features/dashboard/utils/work-rounds";
import type { Commit } from "@/types/github/commit";
import styles from "./work-round-section.module.css";

/** 일꾼이 한 번 돈 회차 하나입니다. 할 일마다의 커밋과, 할 일에 묶이지 않은 커밋을 보여 줘요. */
export function WorkRoundSection({ round, issueNumber }: { readonly round: WorkRound; readonly issueNumber: number }): JSX.Element {
  return (
    <section className={styles.round}>
      {/* 회차와 할 일 수는 데이터라 데이터 색, 「회차」「할 일」은 문구 색 */}
      <h4>
        <span className="data">{round.round}</span>회차
        {round.tasks.length === 0 ? null : <> · 할 일 <span className="data">{doneTaskCount(round)}/{round.tasks.length}</span></>}
      </h4>
      <ol className={styles.tasks}>
        {round.tasks.map((task: WorkTask): JSX.Element => <WorkTaskItem key={task.number} task={task} issueNumber={issueNumber} />)}
      </ol>
      {round.otherCommits.length > 0 ? <h5>할 일에 묶이지 않은 커밋</h5> : null}
      {round.otherCommits.map((commit: Commit): JSX.Element => <CommitItem key={commit.sha} commit={commit} issueNumber={issueNumber} />)}
    </section>
  );
}
