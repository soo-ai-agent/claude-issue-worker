import { Stage } from "@/features/dashboard/types/stage";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import type { WorkTask } from "@/features/dashboard/types/work-task";
import { TaskState } from "@/features/dashboard/types/task-state";
import { readTaskNumber } from "@/features/dashboard/utils/checklist";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { isTestComment } from "@/utils/comment-kind";

const PLAN_START: string = "📝";
const PROMPT_START: string = "🧭";
const ACTIVITY_START: string = "📡";
const STOP_START: string = "⚠️";
const REVIEW_START: string = "## 🔍";
const CI_FIX_START: string = "## 🛠";
const FAILED_MARK: string = "❌";

export function isPlanComment(comment: Comment): boolean {
  return comment.body.startsWith(PLAN_START);
}

export function isPromptComment(comment: Comment): boolean {
  return comment.body.startsWith(PROMPT_START);
}

export function isActivityComment(comment: Comment): boolean {
  return comment.body.startsWith(ACTIVITY_START);
}

export function isStopComment(comment: Comment): boolean {
  return comment.body.startsWith(STOP_START);
}

export function mergeAllComments(detail: Pick<IssueDetail, "comments" | "pullRequestComments">): Comment[] {
  const comments: Comment[] = [...detail.comments, ...detail.pullRequestComments];
  return comments.toSorted((left: Comment, right: Comment): number => left.created_at.localeCompare(right.created_at));
}

export function isReviewComment(comment: Comment): boolean {
  return comment.body.startsWith(REVIEW_START);
}

export function countRoundsByStage(comments: readonly Comment[]): Partial<Record<Stage, number>> {
  return {
    [Stage.TEST]: comments.filter(isTestComment).length,
    [Stage.REVIEW]: comments.filter(isReviewComment).length,
    [Stage.CI]: comments.filter((comment: Comment): boolean => comment.body.startsWith(CI_FIX_START)).length,
  };
}

export function getActivityLines(comment: Comment): string[] {
  const lines: string[] = comment.body.split("\n")
    .filter((line: string): boolean => line !== "" && !line.startsWith("````") && !line.startsWith("<!--"));
  return lines.slice(1);
}

const ACTIVITY_MARK: RegExp = /<!-- claude-run:(\d+) lines:(\d+) -->/;

export interface ActivityMark {
  readonly run: number;
  readonly total: number;
}

export function findActivityMark(comment: Comment): ActivityMark | null {
  const match: RegExpExecArray | null = ACTIVITY_MARK.exec(comment.body);
  return match === null ? null : { run: Number(match[1]), total: Number(match[2]) };
}

export function findRunActivity(comments: readonly Comment[], run: WorkflowRun | null): Comment | undefined {
  const activities: Comment[] = comments.filter(isActivityComment);
  if (run === null) {
    return activities.at(-1);
  }
  return activities.findLast((comment: Comment): boolean => findActivityMark(comment)?.run === run.id)
    ?? activities.findLast((comment: Comment): boolean => findActivityMark(comment) === null && comment.created_at >= run.run_started_at);
}

const FENCE_LINE: RegExp = /^\s*`{3,}.*(\n|$)/gm;

export function removeFenceLines(body: string): string {
  return body.replace(FENCE_LINE, "");
}

export function isFailedVerdict(comment: Comment): boolean {
  const isVerdict: boolean = isTestComment(comment) || isReviewComment(comment);
  return isVerdict && comment.body.split("\n")[0].includes(FAILED_MARK);
}

export function isTesterCommit(commit: Commit, testRuns: readonly WorkflowRun[]): boolean {
  const time: string = commit.commit.committer.date;
  for (const run of testRuns) {
    if (run.run_started_at <= time && (run.status !== "completed" || time <= run.updated_at)) {
      return true;
    }
  }
  return false;
}

function isAfterPlan(commit: Commit, planTime: string | null): boolean {
  return planTime === null || planTime <= commit.commit.committer.date;
}

function getTaskState(commits: readonly Commit[], isNextTask: boolean): TaskState {
  if (commits.length > 0) {
    return TaskState.DONE;
  }
  if (isNextTask) {
    return TaskState.DOING;
  }
  return TaskState.TODO;
}

function makeTasks(taskTexts: readonly string[], commits: readonly Commit[], isWorking: boolean): WorkTask[] {
  const commitsByTask: Commit[][] = taskTexts.map((_: string, index: number): Commit[] =>
    commits.filter((commit: Commit): boolean => readTaskNumber(commit.commit.message) === index + 1));
  const nextTaskIndex: number = commitsByTask.findIndex((taskCommits: Commit[]): boolean => taskCommits.length === 0);
  return taskTexts.map((text: string, index: number): WorkTask => ({
    number: index + 1,
    text: text,
    state: getTaskState(commitsByTask[index], isWorking && index === nextTaskIndex),
    commits: commitsByTask[index],
  }));
}

export interface WorkRoundSource {
  readonly commits: readonly Commit[];
  readonly taskTexts: readonly string[];
  readonly pullRequestComments: readonly Comment[];
  readonly testRuns: readonly WorkflowRun[];
  readonly isWorkerRunning: boolean;
  readonly planTime: string | null;
}

function makeFirstRound(source: WorkRoundSource, commits: readonly Commit[], isLastRound: boolean): WorkRound {
  // 엔진은 다시 착수하면 할 일 번호를 1부터 다시 매기므로 지난 계획의 커밋은 할 일과 짝짓지 않는다.
  const planCommits: Commit[] = commits.filter((commit: Commit): boolean => isAfterPlan(commit, source.planTime));
  const tasks: WorkTask[] = makeTasks(source.taskTexts, planCommits, source.isWorkerRunning && isLastRound);
  const taskCommits: Commit[] = tasks.flatMap((task: WorkTask): readonly Commit[] => task.commits);
  return { round: 1, tasks: tasks, otherCommits: commits.filter((commit: Commit): boolean => !taskCommits.includes(commit)) };
}

export function makeWorkRounds(source: WorkRoundSource): WorkRound[] {
  const failedTimes: string[] = source.pullRequestComments.filter(isFailedVerdict).map((comment: Comment): string => comment.created_at);
  const lastRound: number = failedTimes.length + 1;
  const workerCommits: Commit[] = source.commits.filter((commit: Commit): boolean => !isTesterCommit(commit, source.testRuns));
  const commitsByRound: Map<number, Commit[]> = Map.groupBy(workerCommits, (commit: Commit): number =>
    failedTimes.filter((time: string): boolean => time < commit.commit.committer.date).length + 1);

  const rounds: WorkRound[] = [makeFirstRound(source, commitsByRound.get(1) ?? [], lastRound === 1)];
  for (let round: number = 2; round <= lastRound; round += 1) {
    const commits: Commit[] = commitsByRound.get(round) ?? [];
    if (commits.length > 0) {
      rounds.push({ round: round, tasks: [], otherCommits: commits });
    }
  }
  return rounds;
}

export function countDoneTasks(round: WorkRound): number {
  return round.tasks.filter((task: WorkTask): boolean => task.state === TaskState.DONE).length;
}
