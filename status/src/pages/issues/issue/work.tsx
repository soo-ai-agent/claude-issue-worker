import type { JSX } from "react";
import { Link, useOutletContext } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { getIssuePath } from "@/config/paths";
import commitStyles from "@/features/dashboard/components/commit-item.module.css";
import styles from "@/features/dashboard/components/work-round-section.module.css";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { TaskState } from "@/features/dashboard/types/task-state";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import type { WorkTask } from "@/features/dashboard/types/work-task";
import { readPlanTasks } from "@/features/dashboard/utils/checklist";
import { getCommitSubject } from "@/features/dashboard/utils/commits";
import { getIssueTestRuns, getPullRequestNumbers } from "@/features/dashboard/utils/issue-runs";
import { getDetailStage } from "@/features/dashboard/utils/stage";
import { countDoneTasks, makeWorkRounds } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { IssueDetail } from "@/types/issue-detail";
import { isPlanComment } from "@/utils/comment-kind";
import baseStyles from "@/components/ui/base.module.css";

const TASK_STATE_TEXT: Record<TaskState, string> = {
  [TaskState.DONE]: "끝남",
  [TaskState.DOING]: "하는 중",
  [TaskState.TODO]: "아직",
};

export function IssueWorkRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  const rounds: WorkRound[] = getWorkRounds(detail);
  return (
    <Section card={false} divided title="할 일과 커밋">
      {rounds.length === 0 ? (
        <EmptyState title={isClosed ? "작업 기록 없이 닫힌 이슈예요." : "아직 작업 기록이 없어요."} description={isClosed ? undefined : "일꾼이 첫 커밋을 올리면 쌓여요."} />
      ) : (
        <></>
      )}
      {rounds.map(
        (round: WorkRound): JSX.Element => (
          <RoundSection key={round.round} round={round} issueNumber={detail.issue.number} />
        ),
      )}
    </Section>
  );
}

function getWorkRounds(detail: IssueDetail): WorkRound[] {
  const state: StageState = getDetailStage(detail);
  const prNumbers: number[] = getPullRequestNumbers(detail.pullRequest);
  const lastPlan: Comment | undefined = detail.comments.findLast(isPlanComment);
  return makeWorkRounds({
    commits: detail.commits,
    taskTexts: lastPlan === undefined ? [] : readPlanTasks(lastPlan.body),
    pullRequestComments: detail.pullRequestComments,
    testRuns: getIssueTestRuns(detail.runs, detail.issue.number, prNumbers),
    isWorkerRunning: state.progress === Progress.RUNNING && state.stage === Stage.WORK,
    planTime: lastPlan?.created_at ?? null,
  });
}

function RoundSection({ round, issueNumber }: { round: WorkRound; issueNumber: number }): JSX.Element {
  return (
    <section className={styles.round}>
      <h4>
        <span className={baseStyles.data}>{round.round}</span>회차
        {round.tasks.length > 0 ? (
          <>
            {" "}
            · 할 일{" "}
            <span className={baseStyles.data}>
              {countDoneTasks(round)}/{round.tasks.length}
            </span>
          </>
        ) : (
          <></>
        )}
      </h4>
      <ol className={styles.tasks}>
        {round.tasks.map(
          (task: WorkTask): JSX.Element => (
            <TaskItem key={task.number} task={task} issueNumber={issueNumber} />
          ),
        )}
      </ol>
      {round.otherCommits.length > 0 ? <h5>할 일에 묶이지 않은 커밋</h5> : <></>}
      {round.otherCommits.map(
        (commit: Commit): JSX.Element => (
          <CommitRow key={commit.sha} commit={commit} issueNumber={issueNumber} />
        ),
      )}
    </section>
  );
}

function TaskItem({ task, issueNumber }: { task: WorkTask; issueNumber: number }): JSX.Element {
  return (
    <li className={styles.task} data-state={task.state}>
      <div className={styles.taskTitle}>
        <span className={styles.taskNumber}>{task.number}</span>
        <div className={styles.taskText}>
          <MarkdownView text={task.text} inline />
        </div>
        <span className={styles.taskState}>{TASK_STATE_TEXT[task.state]}</span>
      </div>
      {task.commits.map(
        (commit: Commit): JSX.Element => (
          <CommitRow key={commit.sha} commit={commit} issueNumber={issueNumber} />
        ),
      )}
    </li>
  );
}

function CommitRow({ commit, issueNumber }: { commit: Commit; issueNumber: number }): JSX.Element {
  const subject: string = getCommitSubject(commit);
  return (
    <div className={commitStyles.commit}>
      <a className={commitStyles.sha} href={commit.html_url} title="GitHub 에서 커밋 보기">
        <code>{commit.sha.slice(0, 7)}</code>
      </a>
      <span className={commitStyles.message}>{subject}</span>
      <Link className={commitStyles.page} to={getIssuePath(issueNumber, `commits/${commit.sha}`)} aria-label={`변경 보기: ${subject}`}>
        변경 보기
      </Link>
    </div>
  );
}
