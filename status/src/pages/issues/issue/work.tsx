// 이슈의 「진행」 탭. 계획에 적은 할 일마다 어떤 커밋을 올렸는지 회차별로 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { getIssuePath } from "@/config/paths";
import commitStyles from "@/features/dashboard/components/commit-item.module.css";
import styles from "@/features/dashboard/components/work-round-section.module.css";
import {
  Progress,
  Stage,
  TaskState,
  type WorkRound,
  type WorkTask,
} from "@/features/dashboard/types";
import { readPlanTasks } from "@/features/dashboard/utils/checklist";
import { getCommitSubject } from "@/features/dashboard/utils/commits";
import {
  getDetailStage,
  getIssueTestRuns,
  getPullRequestNumbers,
} from "@/features/dashboard/utils/stage";
import { countDoneTasks, makeWorkRounds } from "@/features/dashboard/utils/work-rounds";
import { issueDetailOptions } from "@/lib/github/issue";
import type { Commit } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { isPlanComment } from "@/utils/comment-kind";

const TASK_STATE_TEXT: Record<TaskState, string> = {
  [TaskState.DONE]: "끝남",
  [TaskState.DOING]: "하는 중",
  [TaskState.TODO]: "아직",
};

export function IssueWorkRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  const rounds = getWorkRounds(detail);
  return (
    <Section card={false} divided title="할 일과 커밋">
      {rounds.length === 0 && (
        <EmptyState
          title={isClosed ? "작업 기록 없이 닫힌 이슈예요." : "아직 작업 기록이 없어요."}
          description={isClosed ? undefined : "일꾼이 첫 커밋을 올리면 쌓여요."}
        />
      )}
      {rounds.map((round) => (
        <RoundSection key={round.round} round={round} issueNumber={issueNumber} />
      ))}
    </Section>
  );
}

function getWorkRounds(detail: IssueDetail): WorkRound[] {
  const state = getDetailStage(detail);
  const prNumbers = getPullRequestNumbers(detail.pullRequest);
  // 다시 착수하면 계획도 다시 적으므로 마지막 계획만 본다
  const lastPlan = detail.comments.findLast(isPlanComment);
  return makeWorkRounds({
    commits: detail.commits,
    taskTexts: lastPlan === undefined ? [] : readPlanTasks(lastPlan.body),
    pullRequestComments: detail.pullRequestComments,
    testRuns: getIssueTestRuns(detail.runs, detail.issue.number, prNumbers),
    isWorkerRunning: state.progress === Progress.RUNNING && state.stage === Stage.WORK,
    planTime: lastPlan?.created_at ?? null,
  });
}

// 한 회차. 할 일 목록을 먼저, 할 일 번호가 없는 커밋을 그 아래에 둔다
function RoundSection({ round, issueNumber }: { round: WorkRound; issueNumber: number }) {
  return (
    <section className={styles.round}>
      <h4>
        <span className="data">{round.round}</span>회차
        {round.tasks.length > 0 && (
          <>
            {" "}
            · 할 일{" "}
            <span className="data">
              {countDoneTasks(round)}/{round.tasks.length}
            </span>
          </>
        )}
      </h4>
      <ol className={styles.tasks}>
        {round.tasks.map((task) => (
          <TaskItem key={task.number} task={task} issueNumber={issueNumber} />
        ))}
      </ol>
      {round.otherCommits.length > 0 && <h5>할 일에 묶이지 않은 커밋</h5>}
      {round.otherCommits.map((commit) => (
        <CommitRow key={commit.sha} commit={commit} issueNumber={issueNumber} />
      ))}
    </section>
  );
}

function TaskItem({ task, issueNumber }: { task: WorkTask; issueNumber: number }) {
  return (
    <li className={styles.task} data-state={task.state}>
      <div className={styles.taskTitle}>
        <span className={styles.taskNumber}>{task.number}</span>
        <div className={styles.taskText}>
          <MarkdownView text={task.text} inline />
        </div>
        <span className={styles.taskState}>{TASK_STATE_TEXT[task.state]}</span>
      </div>
      {task.commits.map((commit) => (
        <CommitRow key={commit.sha} commit={commit} issueNumber={issueNumber} />
      ))}
    </li>
  );
}

function CommitRow({ commit, issueNumber }: { commit: Commit; issueNumber: number }) {
  const subject = getCommitSubject(commit);
  return (
    <div className={commitStyles.commit}>
      <a className={commitStyles.sha} href={commit.html_url} title="GitHub 에서 커밋 보기">
        <code>{commit.sha.slice(0, 7)}</code>
      </a>
      <span className={commitStyles.message}>{subject}</span>
      <Link
        className={commitStyles.page}
        to={getIssuePath(issueNumber, `commits/${commit.sha}`)}
        aria-label={`변경 보기: ${subject}`}
      >
        변경 보기
      </Link>
    </div>
  );
}
