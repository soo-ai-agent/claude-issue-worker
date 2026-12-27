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

const PLAN_START = "📝";
const PROMPT_START = "🧭";
const ACTIVITY_START = "📡";
const STOP_START = "⚠️";
const REVIEW_START = "## 🔍";
const CI_FIX_START = "## 🛠";
const FAILED_MARK = "❌";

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
  return comments.toSorted((left, right) => left.created_at.localeCompare(right.created_at));
}

export function isReviewComment(comment: Comment): boolean {
  return comment.body.startsWith(REVIEW_START);
}

export function countRoundsByStage(comments: readonly Comment[]): Partial<Record<Stage, number>> {
  return {
    [Stage.TEST]: comments.filter(isTestComment).length,
    [Stage.REVIEW]: comments.filter(isReviewComment).length,
    [Stage.CI]: comments.filter((comment) => comment.body.startsWith(CI_FIX_START)).length,
  };
}

export function getActivityLines(comment: Comment): string[] {
  const lines = comment.body.split("\n")
    .filter((line) => line !== "" && !line.startsWith("````") && !line.startsWith("<!--"));
  return lines.slice(1);
}

const ACTIVITY_MARK = /<!-- claude-run:(\d+) lines:(\d+) -->/;

export interface ActivityMark {
  readonly run: number;
  readonly total: number;
}

export function findActivityMark(comment: Comment): ActivityMark | null {
  const match = ACTIVITY_MARK.exec(comment.body);
  return match === null ? null : { run: Number(match[1]), total: Number(match[2]) };
}

export function findRunActivity(comments: readonly Comment[], run: WorkflowRun | null): Comment | undefined {
  const activities = comments.filter(isActivityComment);
  if (run === null) {
    return activities.at(-1);
  }
  return activities.findLast((comment) => findActivityMark(comment)?.run === run.id)
    ?? activities.findLast((comment) => findActivityMark(comment) === null && comment.created_at >= run.run_started_at);
}

const FENCE_LINE = /^\s*`{3,}.*(\n|$)/gm;

export function removeFenceLines(body: string): string {
  return body.replace(FENCE_LINE, "");
}

export function isFailedVerdict(comment: Comment): boolean {
  const isVerdict = isTestComment(comment) || isReviewComment(comment);
  return isVerdict && comment.body.split("\n")[0].includes(FAILED_MARK);
}

export function isTesterCommit(commit: Commit, testRuns: readonly WorkflowRun[]): boolean {
  const time = commit.commit.committer.date;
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
  const commitsByTask = taskTexts.map((_, index) =>
    commits.filter((commit) => readTaskNumber(commit.commit.message) === index + 1));
  const nextTaskIndex = commitsByTask.findIndex((taskCommits) => taskCommits.length === 0);
  return taskTexts.map((text, index): WorkTask => ({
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
  const planCommits = commits.filter((commit) => isAfterPlan(commit, source.planTime));
  const tasks = makeTasks(source.taskTexts, planCommits, source.isWorkerRunning && isLastRound);
  const taskCommits = tasks.flatMap((task) => task.commits);
  return { round: 1, tasks: tasks, otherCommits: commits.filter((commit) => !taskCommits.includes(commit)) };
}

export function makeWorkRounds(source: WorkRoundSource): WorkRound[] {
  const failedTimes = source.pullRequestComments.filter(isFailedVerdict).map((comment) => comment.created_at);
  const lastRound = failedTimes.length + 1;
  const workerCommits = source.commits.filter((commit) => !isTesterCommit(commit, source.testRuns));
  const commitsByRound = Map.groupBy(workerCommits, (commit) =>
    failedTimes.filter((time) => time < commit.commit.committer.date).length + 1);

  const rounds: WorkRound[] = [makeFirstRound(source, commitsByRound.get(1) ?? [], lastRound === 1)];
  for (let round = 2; round <= lastRound; round += 1) {
    const commits: Commit[] = commitsByRound.get(round) ?? [];
    if (commits.length > 0) {
      rounds.push({ round: round, tasks: [], otherCommits: commits });
    }
  }
  return rounds;
}

export function countDoneTasks(round: WorkRound): number {
  return round.tasks.filter((task) => task.state === TaskState.DONE).length;
}
