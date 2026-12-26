import { findPullRequest } from "@/lib/github/branch";
import { branchOfIssue } from "@/config/dashboard";
import { EngineLabel, EngineWorkflow } from "@/config/engine";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { type PersonGuide, askText, personGuide } from "@/features/dashboard/utils/person";
import type { Board } from "@/types/board";
import type { IssueDetail } from "@/types/issue-detail";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { humanReplied } from "@/utils/comment-kind";
import { minutesSince } from "@/utils/time";

export const STAGE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "시작 전",
  [Stage.WORK]: "작업",
  [Stage.TEST]: "테스트",
  [Stage.REVIEW]: "리뷰",
  [Stage.CI]: "CI 확인",
  [Stage.MERGE]: "병합 대기",
  [Stage.CLOSED]: "닫힘",
  [Stage.PERSON]: "사람 확인 필요",
};

export const MODULE_TEXT: Record<Stage, string> = {
  [Stage.QUEUE]: "착수",
  [Stage.WORK]: "일꾼",
  [Stage.TEST]: "테스터",
  [Stage.REVIEW]: "리뷰어",
  [Stage.CI]: "자동 확인",
  [Stage.MERGE]: "사람",
  [Stage.CLOSED]: "사람",
  [Stage.PERSON]: "사람",
};

// 단계마다 누가 무엇을 하는지. 「단계별 흐름」의 단계 화면이 쓴다
export const STAGE_DESCRIPTION: Record<Stage, string> = {
  [Stage.QUEUE]: "claude 라벨이 붙은 이슈를 하나 골라 일꾼에게 넘겨요. 한 번에 한 이슈만 맡겨요.",
  [Stage.WORK]: "코드를 고쳐 브랜치에 올리고 PR 을 만들어요.",
  [Stage.TEST]: "완료 기준으로 테스트를 쓰고 돌려요. 실패하면 일꾼을 다시 불러요.",
  [Stage.REVIEW]: "완료 기준과 구현을 대조해요. 고칠 곳이 있으면 일꾼을 다시 불러요.",
  [Stage.CI]: "PR 의 CI 를 봐요. 실패하면 일꾼에게 고치게 하고, 통과하면 병합 관문을 봐요.",
  [Stage.MERGE]: "관문 결과를 보고 사람이 병합하면 이슈가 닫혀요. 자동 병합을 켜면 관문을 지난 PR 은 엔진이 병합해요.",
  [Stage.CLOSED]: "병합되거나 사람이 닫은 이슈예요. 최근 30개까지 보여요.",
  [Stage.PERSON]: "재작업이 상한(.github/claude.yml 의 CLAUDE_MAX_ROUNDS, 기본 3번)을 넘거나 실행이 실패하면 멈추고 사람을 기다려요.",
};

export const FLOW_STAGES: readonly Stage[] = [
  Stage.QUEUE, Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI, Stage.MERGE, Stage.CLOSED,
];

export const ACTIVE_STAGES: readonly Stage[] = [Stage.WORK, Stage.TEST, Stage.REVIEW];

const TEST_WORKFLOW_FILE: string = EngineWorkflow.TEST;
const LIMIT_LABEL: string = EngineLabel.LIMIT;
const WORKING_LABEL: string = EngineLabel.WORKING;
// 엔진(dispatch, cleanup)은 작업 중 라벨이 붙은 지 이만큼 지나면 작업 중이 아닌 것으로 본다
const WORKING_MAX_MINUTES: number = 120;

// 일꾼이 만드는 작업 브랜치의 앞머리
const WORK_BRANCH_PREFIX: string = "claude/issue-";

const STAGE_BY_WORKFLOW_FILE: Record<string, Stage> = {
  [EngineWorkflow.WORK]: Stage.WORK,
  [TEST_WORKFLOW_FILE]: Stage.TEST,
  [EngineWorkflow.REVIEW]: Stage.REVIEW,
};

const STAGE_BY_PULL_REQUEST_LABEL: readonly (readonly [string, Stage])[] = [
  [EngineLabel.PASSED, Stage.MERGE],
  [EngineLabel.CI, Stage.CI],
  [EngineLabel.TESTING, Stage.TEST],
  [EngineLabel.REVIEWING, Stage.REVIEW],
  [EngineLabel.FIXING, Stage.WORK],
];

function labelNames(labels: readonly Label[]): string[] {
  return labels.map((label: Label): string => label.name);
}

function workflowFile(run: WorkflowRun): string {
  return run.path.slice(run.path.lastIndexOf("/") + 1);
}

/** 역할(일꾼·테스터·리뷰어) 실행이면 그 단계, 아니면 null 을 돌려줍니다. */
export function roleOfRun(run: WorkflowRun): Stage | null {
  return STAGE_BY_WORKFLOW_FILE[workflowFile(run)] ?? null;
}

/** 실행 제목 끝의 "issue #N"·"PR #N" 을 "이슈 #N"·"PR #N" 으로 돌려줍니다. 없으면 null. */
export function targetOfRun(run: WorkflowRun): string | null {
  const match: RegExpExecArray | null = /(issue|pr) #(\d+)\s*$/i.exec(run.display_title);
  if (match === null) {
    return null;
  }
  return match[1].toLowerCase() === "issue" ? `이슈 #${match[2]}` : `PR #${match[2]}`;
}

/**
 * PR 번호를 목록으로 돌려줍니다.
 *
 * @param pullRequest - 이슈의 PR. 없으면 null.
 * @returns PR 이 있으면 번호 하나, 없으면 빈 목록.
 */
export function pullRequestNumbers(pullRequest: PullRequest | null): number[] {
  if (pullRequest === null) {
    return [];
  }
  return [pullRequest.number];
}

/**
 * 실행이 이 이슈의 것인지 돌려줍니다. 실행 이름 끝의 번호와 issue/PR 낱말로 가립니다.
 *
 * @param run - 실행.
 * @param issueNumber - 이슈 번호.
 * @param prNumbers - 이 이슈의 PR 번호 목록.
 * @returns 이 이슈나 그 PR 을 다루는 역할 실행이면 true.
 */
export function runBelongsToIssue(run: WorkflowRun, issueNumber: number, prNumbers: readonly number[]): boolean {
  if (!(workflowFile(run) in STAGE_BY_WORKFLOW_FILE)) {
    return false;
  }
  const match: RegExpExecArray | null = /(issue|pr) #(\d+)\s*$/i.exec(run.display_title);
  if (match === null) {
    return false;
  }
  const number: number = Number(match[2]);
  if (match[1].toLowerCase() === "issue") {
    return number === issueNumber;
  }
  return prNumbers.includes(number);
}

/**
 * 이 이슈의 PR 을 다룬 테스터 실행만 고릅니다.
 *
 * @param runs - 최근 실행 목록.
 * @param issueNumber - 이슈 번호.
 * @param prNumbers - 이 이슈의 PR 번호 목록.
 * @returns 테스터 실행.
 */
export function testRunsOfIssue(runs: readonly WorkflowRun[], issueNumber: number, prNumbers: readonly number[]): WorkflowRun[] {
  return runs.filter((run: WorkflowRun): boolean =>
    workflowFile(run) === TEST_WORKFLOW_FILE && runBelongsToIssue(run, issueNumber, prNumbers));
}

/**
 * 이슈가 지금 어느 단계에 있는지 정합니다. 돌고 있는 실행을 먼저 보고, 없으면 라벨을 봅니다.
 *
 * @param issue - 이슈.
 * @param pullRequest - 이 이슈의 열린 PR. 없으면 null.
 * @param runs - 최근 실행 목록.
 * @param hasHumanReply - 엔진의 마지막 "착수했어요"·"확인할게요" 뒤에 사람이 답했는지.
 * @returns 단계와 진행 상태.
 */
export function stageOfIssue(issue: Issue, pullRequest: PullRequest | null, runs: readonly WorkflowRun[], hasHumanReply: boolean = false): StageState {
  const state: StageState = stageWithoutLimit(issue, pullRequest, runs, hasHumanReply);
  const labels: Label[] = [...issue.labels, ...(pullRequest === null ? [] : pullRequest.labels)];
  if (state.progress !== Progress.RUNNING && labelNames(labels).includes(LIMIT_LABEL)) {
    // PR 이 없으면 라벨만으로는 사람 확인으로 보이지만, 한도로 멈춘 것은 일꾼이다
    const stage: Stage = state.progress === Progress.NEEDS_PERSON ? Stage.WORK : state.stage;
    return { progress: Progress.LIMITED, stage: stage };
  }
  return state;
}

function stageWithoutLimit(issue: Issue, pullRequest: PullRequest | null, runs: readonly WorkflowRun[], hasHumanReply: boolean): StageState {
  if (issue.state === "closed") {
    return { progress: Progress.WAITING, stage: Stage.CLOSED };
  }
  const prNumbers: number[] = pullRequestNumbers(pullRequest);
  for (const run of runs) {
    if (run.status !== "completed" && runBelongsToIssue(run, issue.number, prNumbers)) {
      return { progress: Progress.RUNNING, stage: STAGE_BY_WORKFLOW_FILE[workflowFile(run)], since: run.run_started_at };
    }
  }

  const issueLabels: string[] = labelNames(issue.labels);
  // 라벨을 붙이면 updated_at 도 바뀐다. updated_at 이 2시간보다 오래면 라벨도 그만큼 오래됐다
  const hasWorkingLabel: boolean = issueLabels.includes(WORKING_LABEL);
  const workingIsStale: boolean = hasWorkingLabel && minutesSince(issue.updated_at) > WORKING_MAX_MINUTES;
  const isWorking: boolean = hasWorkingLabel && !workingIsStale;
  // 일꾼이 시작하지 못했거나 도중에 죽으면 작업 라벨이 남는다
  const staleState: StageState = { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.STALE };
  if (pullRequest !== null) {
    const pullRequestLabels: string[] = labelNames(pullRequest.labels);
    if (pullRequestLabels.includes(EngineLabel.HALTED)) {
      // 멈춘 까닭은 엔진이 PR 에 남긴 코멘트에 있다. 이슈 화면이 그 코멘트로 까닭을 더 좁힌다(personGuideOfDetail)
      return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.HALTED };
    }
    for (const [label, stage] of STAGE_BY_PULL_REQUEST_LABEL) {
      if (pullRequestLabels.includes(label)) {
        return { progress: Progress.WAITING, stage: stage };
      }
    }
    if (isWorking) {
      return { progress: Progress.WAITING, stage: Stage.WORK };
    }
    if (workingIsStale) {
      return staleState;
    }
    return { progress: Progress.WAITING, stage: Stage.TEST };
  }
  if (isWorking) {
    return { progress: Progress.WAITING, stage: Stage.WORK };
  }
  if (workingIsStale) {
    return staleState;
  }
  if (issueLabels.includes(EngineLabel.SENT) && hasHumanReply) {
    // 엔진은 답을 받으면 다음 확인 때 다시 착수한다. 앞 이슈가 작업 중이면 기다린다
    return { progress: Progress.WAITING, stage: Stage.QUEUE };
  }
  if (issueLabels.includes(EngineLabel.SENT)) {
    // 엔진이 물었거나, 일꾼이 실패했거나, 바꾼 것 없이 끝났다
    return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.NOT_STARTED };
  }
  return { progress: Progress.WAITING, stage: Stage.QUEUE };
}

/**
 * 이 이슈나 그 PR 을 다루며 아직 끝나지 않은 역할 실행입니다. 없으면 null.
 * 같은 브랜치의 다음 실행이 앞 실행 뒤에서 기다릴 수 있으므로 도는 실행을 먼저 고릅니다.
 *
 * @param detail - 이슈 화면이 읽은 것. runs 는 최근 것부터입니다.
 * @returns 도는 실행, 없으면 기다리는 실행.
 */
export function unfinishedRunOfDetail(detail: IssueDetail): WorkflowRun | null {
  const prNumbers: number[] = pullRequestNumbers(detail.pullRequest);
  const unfinished: WorkflowRun[] = detail.runs.filter((run: WorkflowRun): boolean =>
    run.status !== "completed" && runBelongsToIssue(run, detail.issue.number, prNumbers));
  return unfinished.find((run: WorkflowRun): boolean => run.status === "in_progress") ?? unfinished[0] ?? null;
}

/**
 * 이슈 화면이 읽은 것으로 단계를 정합니다. 닫힌 PR 은 없는 것으로 봅니다.
 *
 * @param detail - 이슈 화면이 읽은 것.
 * @returns 단계와 진행 상태.
 */
export function stageOfDetail(detail: IssueDetail): StageState {
  const hasHumanReply: boolean = humanReplied(detail.comments);
  if (detail.pullRequest !== null && detail.pullRequest.state === "open") {
    return stageOfIssue(detail.issue, detail.pullRequest, detail.runs, hasHumanReply);
  }
  return stageOfIssue(detail.issue, null, detail.runs, hasHumanReply);
}

/**
 * 보드의 이슈마다 PR 과 단계를 짝지은 카드를 만듭니다.
 *
 * @param board - 열린 이슈, 열린 PR, 최근 실행.
 * @returns 이슈 순서대로의 카드.
 */
export function createCards(board: Board): IssueCard[] {
  return board.issues.map((issue: Issue): IssueCard => {
    const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, branchOfIssue(issue.number));
    const hasHumanReply: boolean = board.repliedIssueNumbers.includes(issue.number);
    return { issue: issue, pullRequest: pullRequest, state: stageOfIssue(issue, pullRequest, board.runs, hasHumanReply) };
  });
}

/**
 * 일꾼이 연 열린 PR(claude/issue-N 브랜치) 가운데 어느 카드에도 묶이지 않은 것을 고릅니다.
 * 이슈의 claude 라벨이 빠졌거나 오래전에 닫혀 보드가 읽지 않은 이슈의 PR 입니다. 이슈 목록의 PR 칸에 나오지 않아 따로 보여 줍니다.
 *
 * @param pullRequests - 보드의 열린 PR.
 * @param cards - 보드의 카드.
 * @returns 받은 순서대로의 PR.
 */
export function pullRequestsWithoutCard(pullRequests: readonly PullRequest[], cards: readonly IssueCard[]): PullRequest[] {
  const linked: Set<number> = new Set(cards.flatMap((card: IssueCard): number[] => pullRequestNumbers(card.pullRequest)));
  return pullRequests.filter((pullRequest: PullRequest): boolean =>
    pullRequest.head.ref.startsWith(WORK_BRANCH_PREFIX) && !linked.has(pullRequest.number));
}

/**
 * 사람이 확인해야 하는 이슈를 고릅니다.
 *
 * @param cards - 보드의 카드.
 * @returns 사람 확인이 필요한 이슈의 카드.
 */
export function personItems(cards: readonly IssueCard[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => card.state.progress === Progress.NEEDS_PERSON);
}

/**
 * 단계를 사람이 읽을 한 문장으로 바꿉니다.
 *
 * @param state - 이슈의 단계와 진행 상태.
 * @returns 지금 무슨 일이 일어나는지 적은 문장.
 */
export function stageSentence(state: StageState): string {
  if (state.progress === Progress.RUNNING) {
    return `${MODULE_TEXT[state.stage]} 실행이 도는 중이에요 (${minutesSince(state.since)}분째)`;
  }
  // 사람이 할 일이 있는 상태는 모든 화면이 같은 말을 쓰게 표(person.ts)의 부탁 문장을 그대로 쓴다
  const guide: PersonGuide | null = personGuide(state);
  if (guide !== null) {
    return askText(guide.ask);
  }
  if (state.stage === Stage.CI) {
    return "리뷰를 통과했어요. CI 와 병합 관문을 기다려요";
  }
  if (state.stage === Stage.CLOSED) {
    return "닫혔어요";
  }
  if (state.stage === Stage.QUEUE) {
    return "착수를 기다려요";
  }
  return `${STAGE_TEXT[state.stage]} 단계에서 다음 실행을 기다려요`;
}
