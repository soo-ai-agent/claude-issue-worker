// 일꾼의 커밋을 회차로 나누고, 계획의 할 일과 짝짓는다.
// 회차: 일꾼이 만들거나 고친 것을 테스터와 리뷰어가 한 번씩 보는 묶음. 실패할 때마다 다음 회차가 시작된다.
import { Stage, TaskState, type WorkRound, type WorkTask } from "@/features/dashboard/types";
import { readTaskNumber } from "@/features/dashboard/utils/checklist";
import type { Comment, Commit, WorkflowRun } from "@/types/github";
import type { PersonComments } from "@/types/shared";
import {
  isActivityComment,
  isCiFailedComment,
  isFailedVerdict,
  isReviewComment,
  isTestComment,
} from "@/utils/comment-kind";

// 코멘트를 가리는 함수는 comment-kind.ts 에 있다. 이 파일에서 가져다 쓰는 화면이 있어 함께 내보낸다.
export {
  isActivityComment,
  isPlanComment,
  isPromptComment,
  isReviewComment,
  isStopComment,
} from "@/utils/comment-kind";

// ── 회차와 할 일 ────────────────────────────────────

export interface WorkRoundSource {
  commits: Commit[];
  taskTexts: string[];
  pullRequestComments: Comment[];
  testRuns: WorkflowRun[];
  isWorkerRunning: boolean;
  planTime: string | null;
}

export function makeWorkRounds(source: WorkRoundSource): WorkRound[] {
  // 1. 일꾼의 커밋만 골라 회차로 나눈다.
  const failedComments = source.pullRequestComments.filter(isFailedVerdict);
  const failedTimes = failedComments.map((comment) => comment.created_at);
  const workerCommits = source.commits.filter((commit) => !isTesterCommit(commit, source.testRuns));
  const commitsByRound = Map.groupBy(workerCommits, (commit) =>
    getRoundIndex(failedTimes, commit.commit.committer.date),
  );

  // 2. 첫 회차의 커밋을 계획의 할 일과 짝짓는다.
  // 엔진은 다시 착수하면 할 일 번호를 1부터 다시 매기므로 지난 계획의 커밋은 할 일과 짝짓지 않는다.
  const { planTime } = source;
  const firstCommits = commitsByRound.get(0) ?? [];
  const planCommits = firstCommits.filter(
    (commit) => planTime === null || planTime <= commit.commit.committer.date,
  );
  const isWorkingOnTasks = source.isWorkerRunning && failedTimes.length === 0;
  const tasks = makeTasks(source.taskTexts, planCommits, isWorkingOnTasks);
  const taskCommits = tasks.flatMap((task) => task.commits);
  const otherCommits = firstCommits.filter((commit) => !taskCommits.includes(commit));

  // 3. 다음 회차부터는 커밋만 보여 준다. 커밋이 없는 회차는 뺀다.
  const rounds: WorkRound[] = [{ round: 1, tasks, otherCommits }];
  for (let index = 1; index <= failedTimes.length; index += 1) {
    const commits = commitsByRound.get(index) ?? [];
    if (commits.length > 0) {
      rounds.push({ round: index + 1, tasks: [], otherCommits: commits });
    }
  }
  return rounds;
}

// 그 시각보다 먼저 끝난 회차의 수. 첫 회차는 0 이다.
export function getRoundIndex(roundEndTimes: string[], time: string): number {
  return roundEndTimes.filter((endTime) => endTime < time).length;
}

// 테스트 실행이 도는 동안 올라온 커밋은 테스터의 커밋이다.
export function isTesterCommit(commit: Commit, testRuns: WorkflowRun[]): boolean {
  const time = commit.commit.committer.date;
  return testRuns.some((run) => {
    const isAfterStart = run.run_started_at <= time;
    const isBeforeEnd = run.status !== "completed" || time <= run.updated_at;
    return isAfterStart && isBeforeEnd;
  });
}

// 커밋이 있는 할 일은 마친 것이다. 일꾼이 도는 동안에는 커밋이 없는 첫 할 일을 하는 중으로 본다.
function makeTasks(taskTexts: string[], commits: Commit[], isWorking: boolean): WorkTask[] {
  const tasks: WorkTask[] = [];
  let hasDoingTask = false;
  for (const [index, text] of taskTexts.entries()) {
    const number = index + 1;
    const taskCommits = commits.filter(
      (commit) => readTaskNumber(commit.commit.message) === number,
    );
    let state = TaskState.TODO;
    if (taskCommits.length > 0) {
      state = TaskState.DONE;
    } else if (isWorking && !hasDoingTask) {
      state = TaskState.DOING;
      hasDoingTask = true;
    }
    tasks.push({ number, text, state, commits: taskCommits });
  }
  return tasks;
}

export function countDoneTasks(round: WorkRound): number {
  return round.tasks.filter((task) => task.state === TaskState.DONE).length;
}

// 테스트, 리뷰, CI 를 몇 번째 하고 있는지 센다.
export function countRoundsByStage(comments: Comment[]): Partial<Record<Stage, number>> {
  return {
    [Stage.TEST]: comments.filter(isTestComment).length,
    [Stage.REVIEW]: comments.filter(isReviewComment).length,
    [Stage.CI]: comments.filter(isCiFailedComment).length,
  };
}

// 이슈와 PR 의 코멘트를 시간 순서로 합친다.
export function mergeAllComments(detail: PersonComments): Comment[] {
  const comments = [...detail.comments, ...detail.pullRequestComments];
  return comments.toSorted((left, right) => left.created_at.localeCompare(right.created_at));
}

// ── 활동 코멘트(📡): 역할이 도는 동안 남긴 기록 ─────

// 그 실행의 활동 코멘트를 찾는다.
export function findRunActivity(comments: Comment[], run: WorkflowRun | null): Comment | undefined {
  const activities = comments.filter(isActivityComment);
  if (run === null) {
    return activities.at(-1);
  }
  const markedActivity = activities.findLast(
    (comment) => findActivityMark(comment)?.run === run.id,
  );
  if (markedActivity !== undefined) {
    return markedActivity;
  }
  // 숨은 표시가 없는 옛 코멘트는 실행이 시작한 뒤의 것이면 그 실행의 기록으로 본다.
  return activities.findLast(
    (comment) => findActivityMark(comment) === null && comment.created_at >= run.run_started_at,
  );
}

export interface ActivityMark {
  run: number;
  total: number;
}

// 활동 코멘트에 숨은 표시. 예: 「<!-- claude-run:123 lines:41 -->」 는 실행 123 의 기록이고 모두 41줄이다.
const ACTIVITY_MARK = /<!-- claude-run:(\d+) lines:(\d+) -->/;

export function findActivityMark(comment: Comment): ActivityMark | null {
  const match = ACTIVITY_MARK.exec(comment.body);
  return match === null ? null : { run: Number(match[1]), total: Number(match[2]) };
}

// 첫 줄(「📡 일꾼 활동이에요…」)과 글을 감싼 표시를 뺀 활동 기록의 줄
export function getActivityLines(comment: Comment): string[] {
  const lines = comment.body.split("\n").filter((line) => {
    const isCodeFence = line.startsWith("````");
    const isHiddenMark = line.startsWith("<!--");
    return line !== "" && !isCodeFence && !isHiddenMark;
  });
  return lines.slice(1);
}

// 코드 블록을 여닫는 줄. 예: 「```」, 「````text」
const FENCE_LINE = /^\s*`{3,}.*(\n|$)/gm;

export function removeFenceLines(body: string): string {
  return body.replace(FENCE_LINE, "");
}
