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

export interface WorkRoundSource {
  commits: Commit[];
  taskTexts: string[];
  pullRequestComments: Comment[];
  testRuns: WorkflowRun[];
  isWorkerRunning: boolean;
  planTime: string | null;
}

export function makeWorkRounds(source: WorkRoundSource): WorkRound[] {
  const roundEndTimes = getRoundEndTimes(source.pullRequestComments);
  const workerCommits = source.commits.filter((commit) => !isTesterCommit(commit, source.testRuns));
  const commitsByRound = Map.groupBy(workerCommits, (commit) =>
    getRoundIndex(roundEndTimes, commit.commit.committer.date),
  );

  const isWorkingOnTasks = source.isWorkerRunning && roundEndTimes.length === 0;
  const rounds = [makeFirstRound(source, commitsByRound.get(0) ?? [], isWorkingOnTasks)];
  for (let index = 1; index <= roundEndTimes.length; index += 1) {
    const commits = commitsByRound.get(index) ?? [];
    if (commits.length > 0) {
      rounds.push({ round: index + 1, tasks: [], otherCommits: commits });
    }
  }
  return rounds;
}

function makeFirstRound(
  source: WorkRoundSource,
  commits: Commit[],
  isWorkingOnTasks: boolean,
): WorkRound {
  // 엔진은 다시 착수하면 할 일 번호를 1부터 다시 매기므로 지난 계획의 커밋은 짝짓지 않는다
  const { planTime } = source;
  const planCommits = commits.filter(
    (commit) => planTime === null || planTime <= commit.commit.committer.date,
  );
  const tasks = makeTasks(source.taskTexts, planCommits, isWorkingOnTasks);
  const taskCommits = tasks.flatMap((task) => task.commits);
  const otherCommits = commits.filter((commit) => !taskCommits.includes(commit));
  return { round: 1, tasks, otherCommits };
}

export function getRoundEndTimes(comments: Comment[]): string[] {
  const roundEnds = comments.filter(
    (comment) => isFailedVerdict(comment) || isCiFailedComment(comment),
  );
  return roundEnds.map((comment) => comment.created_at);
}

export function getRoundIndex(roundEndTimes: string[], time: string): number {
  return roundEndTimes.filter((endTime) => endTime < time).length;
}

export function isTesterCommit(commit: Commit, testRuns: WorkflowRun[]): boolean {
  const time = commit.commit.committer.date;
  return testRuns.some((run) => {
    const isAfterStart = run.run_started_at <= time;
    const isBeforeEnd = run.status !== "completed" || time <= run.updated_at;
    return isAfterStart && isBeforeEnd;
  });
}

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

export function findRefixStage(comments: Comment[]): Stage | null {
  const lastResult = comments.findLast(
    (comment) => isTestComment(comment) || isReviewComment(comment) || isCiFailedComment(comment),
  );
  if (lastResult === undefined) {
    return null;
  }
  if (isCiFailedComment(lastResult)) {
    return Stage.CI;
  }
  if (!isFailedVerdict(lastResult)) {
    return null;
  }
  return isTestComment(lastResult) ? Stage.TEST : Stage.REVIEW;
}

export function mergeAllComments(detail: PersonComments): Comment[] {
  const comments = [...detail.comments, ...detail.pullRequestComments];
  return comments.toSorted((left, right) => left.created_at.localeCompare(right.created_at));
}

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

interface ActivityMark {
  run: number;
  total: number;
}

// 예: 「<!-- claude-run:123 lines:41 -->」 는 실행 123 의 기록이고 모두 41줄이다
const ACTIVITY_MARK = /<!-- claude-run:(\d+) lines:(\d+) -->/;

export function findActivityMark(comment: Comment): ActivityMark | null {
  const match = ACTIVITY_MARK.exec(comment.body);
  return match === null ? null : { run: Number(match[1]), total: Number(match[2]) };
}

export function getActivityLines(comment: Comment): string[] {
  const lines = comment.body.split("\n").filter((line) => {
    const isCodeFence = line.startsWith("````");
    const isHiddenMark = line.startsWith("<!--");
    return line !== "" && !isCodeFence && !isHiddenMark;
  });
  return lines.slice(1);
}
