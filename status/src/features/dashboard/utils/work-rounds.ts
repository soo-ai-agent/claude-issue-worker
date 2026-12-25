import { Stage } from "@/features/dashboard/types/stage";
import { TaskState, type WorkRound, type WorkTask } from "@/features/dashboard/types/work-round";
import { taskNumberOfCommit } from "@/features/dashboard/utils/checklist";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment, Commit, WorkflowRun } from "@/types/github";

const PLAN_START: string = "📝";
const PROMPT_START: string = "🧭";
const ACTIVITY_START: string = "📡";
const STOP_START: string = "⚠️";
// Eval 도 "## 🧪 Eval" 코멘트를 남기므로 엔진처럼 전체 제목으로 가린다
export const TEST_START: string = "## 🧪 Claude 테스트";
const REVIEW_START: string = "## 🔍";
const CI_FIX_START: string = "## 🛠";
const FAILED_MARK: string = "❌";

// 엔진이 남기는 코멘트의 첫머리. 이것으로 시작하지 않으면 사람이 쓴 코멘트로 본다
const AGENT_COMMENT_STARTS: readonly string[] = [
  "📝", "📋", "🧭", "📡", "🤖", "❓", "## 🧪", "## 🔍", "⚠️", "⏸", "▶️", "## 🛠", "## 🚦",
];
// 엔진(dispatch)이 사람의 답을 세는 기준점: "착수했어요" 와 "확인할게요"
const DISPATCH_ASK_STARTS: readonly string[] = ["🤖 착수", "❓"];

export function isPersonComment(comment: Comment): boolean {
  return !AGENT_COMMENT_STARTS.some((start: string) => comment.body.startsWith(start));
}

/**
 * 마지막 "착수했어요" 나 "확인할게요" 뒤에 사람이 답했는지 돌려줍니다. 엔진은 답이 있으면 다시 착수합니다.
 *
 * @param comments - 이슈 코멘트. 오래된 것부터.
 * @returns 기준점 뒤에 사람 코멘트가 있으면 true.
 */
export function humanReplied(comments: readonly Comment[]): boolean {
  const lastAsk: number = comments.findLastIndex((comment: Comment) =>
    DISPATCH_ASK_STARTS.some((start: string) => comment.body.startsWith(start)));
  return comments.slice(lastAsk + 1).some(isPersonComment);
}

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

/** 이슈와 그 PR 의 코멘트를 오래된 순으로 합칩니다. */
export function commentsOfIssueAndPullRequest(detail: Pick<IssueDetail, "comments" | "pullRequestComments">): Comment[] {
  const comments: Comment[] = [...detail.comments, ...detail.pullRequestComments];
  return comments.toSorted((a: Comment, b: Comment) => a.created_at.localeCompare(b.created_at));
}

export function isTestComment(comment: Comment): boolean {
  return comment.body.startsWith(TEST_START);
}

export function isReviewComment(comment: Comment): boolean {
  return comment.body.startsWith(REVIEW_START);
}

/**
 * 단계마다 몇 번 돌았는지 셉니다. 테스트와 리뷰는 결과 코멘트, CI 는 고치기 요청 코멘트로 셉니다.
 *
 * @param comments - 이슈와 PR 의 코멘트.
 * @returns 한 번 이상 돈 단계의 횟수.
 */
export function roundsByStage(comments: readonly Comment[]): Partial<Record<Stage, number>> {
  return {
    [Stage.TEST]: comments.filter(isTestComment).length,
    [Stage.REVIEW]: comments.filter(isReviewComment).length,
    [Stage.CI]: comments.filter((comment: Comment) => comment.body.startsWith(CI_FIX_START)).length,
  };
}

/**
 * 활동 코멘트의 기록 줄을 돌려줍니다. 엔진이 마지막 40줄을 남겨요.
 *
 * @param comment - 📡 활동 코멘트.
 * @returns 코드 블록 안의 줄들.
 */
export function activityLines(comment: Comment): string[] {
  const lines: string[] = comment.body.split("\n")
    .filter((line: string) => line !== "" && !line.startsWith("````") && !line.startsWith("<!--"));
  return lines.slice(1);
}

// 엔진이 활동 코멘트 끝에 숨겨 두는 표시: <!-- claude-run:실행번호 lines:지금까지의줄수 -->
const ACTIVITY_MARK: RegExp = /<!-- claude-run:(\d+) lines:(\d+) -->/;

/**
 * 활동 코멘트를 남긴 실행 번호와 그 실행이 지금까지 남긴 줄 수입니다. 예전 엔진의 코멘트에는 없어요.
 *
 * @param comment - 📡 활동 코멘트.
 * @returns 표시가 없으면 null.
 */
export function activityMark(comment: Comment): { run: number; total: number } | null {
  const match: RegExpExecArray | null = ACTIVITY_MARK.exec(comment.body);
  return match === null ? null : { run: Number(match[1]), total: Number(match[2]) };
}

/**
 * 실행의 활동 코멘트를 고릅니다. 실행이 없으면 마지막 활동 코멘트입니다.
 * 표시가 없는 예전 코멘트는 실행이 시작한 뒤에 생긴 마지막 것으로 봅니다.
 *
 * @param comments - 이슈와 PR 의 코멘트. 오래된 것부터입니다.
 * @param run - 끝나지 않은 실행.
 * @returns 없으면 undefined.
 */
export function activityOfRun(comments: readonly Comment[], run: WorkflowRun | null): Comment | undefined {
  const activities: Comment[] = comments.filter(isActivityComment);
  if (run === null) {
    return activities.at(-1);
  }
  return activities.findLast((comment: Comment) => activityMark(comment)?.run === run.id)
    ?? activities.findLast((comment: Comment) => activityMark(comment) === null && comment.created_at >= run.run_started_at);
}

/**
 * 코드 펜스 줄(``` 이나 ```` 와 언어)을 걷어 냅니다. 활동 코멘트는 기록을 ````text 로 감쌉니다.
 *
 * @param body - 코멘트 본문.
 * @returns 펜스 줄을 뺀 본문.
 */
export function withoutFenceLines(body: string): string {
  return body.replace(/^\s*`{3,}.*(\n|$)/gm, "");
}

function isFailedVerdict(comment: Comment): boolean {
  const isVerdict: boolean = isTestComment(comment) || isReviewComment(comment);
  return isVerdict && comment.body.split("\n")[0].includes(FAILED_MARK);
}

/**
 * 커밋이 테스터의 것인지 돌려줍니다. 테스터 실행이 돈 시간에 만들어진 커밋을 테스터의 것으로 봅니다.
 *
 * @param commit - 브랜치의 커밋.
 * @param testRuns - 이 PR 의 테스터 실행.
 * @returns 테스터 실행 중에 만들어졌으면 true.
 */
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

function taskState(commits: readonly Commit[], isNextTask: boolean): TaskState {
  if (commits.length > 0) {
    return TaskState.DONE;
  }
  if (isNextTask) {
    return TaskState.DOING;
  }
  return TaskState.TODO;
}

/**
 * 브랜치의 커밋을 회차로 나누고 할 일과 짝짓습니다.
 *
 * 계획은 1회차에만 있습니다. 테스터의 커밋은 뺍니다.
 * 엔진은 다시 착수할 때마다 새 계획을 올리고 할 일 번호를 1부터 다시 매기므로,
 * 마지막 계획보다 앞선 커밋은 할 일과 짝짓지 않습니다.
 *
 * @param commits - 브랜치의 커밋. 오래된 것부터.
 * @param taskTexts - 1회차 계획의 할 일.
 * @param pullRequestComments - PR 코멘트.
 * @param testRuns - 이 PR 의 테스터 실행.
 * @param workerIsRunning - 일꾼 실행이 지금 도는지. 돌면 마지막 회차의 다음 할 일을 Doing 으로 표시합니다.
 * @param planTime - 마지막 계획 코멘트를 올린 시각. 계획이 없으면 null.
 * @returns 회차 목록. 1회차는 커밋이 없어도 들어갑니다.
 */
export function workRounds(
  commits: readonly Commit[],
  taskTexts: readonly string[],
  pullRequestComments: readonly Comment[],
  testRuns: readonly WorkflowRun[],
  workerIsRunning: boolean,
  planTime: string | null = null,
): WorkRound[] {
  const failedComments: Comment[] = pullRequestComments.filter(isFailedVerdict);
  const failedTimes: string[] = failedComments.map((comment: Comment) => comment.created_at);
  const workerCommits: Commit[] = commits.filter((commit: Commit) => !isTesterCommit(commit, testRuns));
  const lastRound: number = failedTimes.length + 1;

  const rounds: WorkRound[] = [];
  for (let round: number = 1; round <= lastRound; round += 1) {
    const roundCommits: Commit[] = workerCommits.filter((commit: Commit) => {
      const failuresBefore: number = failedTimes.filter((time: string) => time < commit.commit.committer.date).length;
      return failuresBefore === round - 1;
    });
    let roundTaskTexts: readonly string[] = [];
    if (round === 1) {
      roundTaskTexts = taskTexts;
    }

    let nextTaskIsMarked: boolean = false;
    const tasks: WorkTask[] = [];
    for (const [index, text] of roundTaskTexts.entries()) {
      const number: number = index + 1;
      const taskCommits: Commit[] = roundCommits.filter((commit: Commit) =>
        isAfterPlan(commit, planTime) && taskNumberOfCommit(commit.commit.message) === number);
      const isNextTask: boolean = workerIsRunning && round === lastRound && !nextTaskIsMarked && taskCommits.length === 0;
      if (isNextTask) {
        nextTaskIsMarked = true;
      }
      tasks.push({ number: number, text: text, state: taskState(taskCommits, isNextTask), commits: taskCommits });
    }
    const otherCommits: Commit[] = roundCommits.filter((commit: Commit) => {
      const number: number = taskNumberOfCommit(commit.commit.message);
      return !isAfterPlan(commit, planTime) || number < 1 || number > roundTaskTexts.length;
    });
    if (round === 1 || otherCommits.length > 0) {
      rounds.push({ round: round, tasks: tasks, otherCommits: otherCommits });
    }
  }
  return rounds;
}
