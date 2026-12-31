import { Stage } from "@/features/dashboard/types/stage";
import { TaskState } from "@/features/dashboard/types/task-state";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import type { WorkTask } from "@/features/dashboard/types/work-task";
import { readTaskNumber } from "@/features/dashboard/utils/checklist";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { PersonComments } from "@/types/person-comments";
import { isActivityComment, isCiFailedComment, isFailedVerdict, isReviewComment, isTestComment } from "@/utils/comment-kind";

export interface WorkRoundSource {
  commits: Commit[];
  taskTexts: string[];
  pullRequestComments: Comment[];
  testRuns: WorkflowRun[];
  isWorkerRunning: boolean;
  planTime: string | null;
}

export function makeWorkRounds(source: WorkRoundSource): WorkRound[] {
  const roundEndTimes: string[] = getRoundEndTimes(source.pullRequestComments);
  const workerCommits: Commit[] = source.commits.filter((commit: Commit): boolean => !isTesterCommit(commit, source.testRuns));
  const commitsByRound: Map<number, Commit[]> = Map.groupBy(workerCommits, (commit: Commit): number => getRoundIndex(roundEndTimes, commit.commit.committer.date));

  const isWorkingOnTasks: boolean = source.isWorkerRunning && roundEndTimes.length === 0;
  const rounds: WorkRound[] = [makeFirstRound(source, commitsByRound.get(0) ?? [], isWorkingOnTasks)];
  for (let index: number = 1; index <= roundEndTimes.length; index += 1) {
    const commits: Commit[] = commitsByRound.get(index) ?? [];
    if (commits.length > 0) {
      rounds.push({ round: index + 1, tasks: [], otherCommits: commits });
    }
  }
  return rounds;
}

function makeFirstRound(source: WorkRoundSource, commits: readonly Commit[], isWorkingOnTasks: boolean): WorkRound {
  // 엔진은 다시 착수하면 할 일 번호를 1부터 다시 매기므로 지난 계획의 커밋은 짝짓지 않는다
  const { planTime }: WorkRoundSource = source;
  const planCommits: Commit[] = commits.filter((commit: Commit): boolean => planTime === null || planTime <= commit.commit.committer.date);
  const tasks: WorkTask[] = makeTasks(source.taskTexts, planCommits, isWorkingOnTasks);
  const taskCommits: Commit[] = tasks.flatMap((task: WorkTask): Commit[] => task.commits);
  const otherCommits: Commit[] = commits.filter((commit: Commit): boolean => !taskCommits.includes(commit));
  return { round: 1, tasks, otherCommits };
}

export function getRoundEndTimes(comments: readonly Comment[]): string[] {
  const roundEnds: Comment[] = comments.filter((comment: Comment): boolean => isFailedVerdict(comment) || isCiFailedComment(comment));
  return roundEnds.map((comment: Comment): string => comment.created_at);
}

export function getRoundIndex(roundEndTimes: readonly string[], time: string): number {
  return roundEndTimes.filter((endTime: string): boolean => endTime < time).length;
}

export function isTesterCommit(commit: Commit, testRuns: readonly WorkflowRun[]): boolean {
  const time: string = commit.commit.committer.date;
  return testRuns.some((run: WorkflowRun): boolean => {
    const isAfterStart: boolean = run.run_started_at <= time;
    const isBeforeEnd: boolean = run.status !== "completed" || time <= run.updated_at;
    return isAfterStart && isBeforeEnd;
  });
}

function makeTasks(taskTexts: readonly string[], commits: readonly Commit[], isWorking: boolean): WorkTask[] {
  const tasks: WorkTask[] = [];
  let hasDoingTask: boolean = false;
  for (const [index, text] of taskTexts.entries()) {
    const number: number = index + 1;
    const taskCommits: Commit[] = commits.filter((commit: Commit): boolean => readTaskNumber(commit.commit.message) === number);
    let state: TaskState = TaskState.TODO;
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
  return round.tasks.filter((task: WorkTask): boolean => task.state === TaskState.DONE).length;
}

export function findRefixStage(comments: readonly Comment[]): Stage | null {
  const lastResult: Comment | undefined = comments.findLast((comment: Comment): boolean => isTestComment(comment) || isReviewComment(comment) || isCiFailedComment(comment));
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
  const comments: Comment[] = [...detail.comments, ...detail.pullRequestComments];
  return comments.toSorted((left: Comment, right: Comment): number => left.created_at.localeCompare(right.created_at));
}

export function findRunActivity(comments: readonly Comment[], run: WorkflowRun | null): Comment | undefined {
  const activities: Comment[] = comments.filter(isActivityComment);
  if (run === null) {
    return activities.at(-1);
  }
  const markedActivity: Comment | undefined = activities.findLast((comment: Comment): boolean => findActivityMark(comment)?.run === run.id);
  if (markedActivity !== undefined) {
    return markedActivity;
  }
  // 숨은 표시가 없는 옛 코멘트는 실행이 시작한 뒤의 것이면 그 실행의 기록으로 본다.
  return activities.findLast((comment: Comment): boolean => findActivityMark(comment) === null && comment.created_at >= run.run_started_at);
}

interface ActivityMark {
  run: number;
  total: number;
}

// 예: 「<!-- claude-run:123 lines:41 -->」 는 실행 123 의 기록이고 모두 41줄이다
const ACTIVITY_MARK: RegExp = /<!-- claude-run:(\d+) lines:(\d+) -->/;

export function findActivityMark(comment: Comment): ActivityMark | null {
  const match: RegExpExecArray | null = ACTIVITY_MARK.exec(comment.body);
  return match === null ? null : { run: Number(match[1]), total: Number(match[2]) };
}

export function getActivityLines(comment: Comment): string[] {
  const lines: string[] = comment.body.split("\n").filter((line: string): boolean => {
    const isCodeFence: boolean = line.startsWith("````");
    const isHiddenMark: boolean = line.startsWith("<!--");
    return line !== "" && !isCodeFence && !isHiddenMark;
  });
  return lines.slice(1);
}
