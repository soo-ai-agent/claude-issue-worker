import { LOG_BRANCH } from "@/lib/github/workspace";
import { FINISHED_GRACE_MS, STALE_TURN_MS } from "@/config/refresh-interval";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";
import type { Workspace } from "@/types/workspace";
import type { WorkflowRun } from "@/types/github/workflow-run";

// 실행 이름(run-name)과 기록 폴더에 들어가므로 영문 소문자, 숫자, - 만 쓴다
const NAME_PATTERN: RegExp = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * 등록하려는 작업 공간에서 고칠 점을 돌려줍니다. 없으면 null 입니다.
 *
 * @param workspace - 등록하려는 작업 공간.
 * @param defaultBranch - 저장소 기본 브랜치. Claude 가 바로 커밋하면 안 되는 브랜치입니다.
 * @param baseBranch - 엔진이 새 브랜치를 떼어 오는 기준 브랜치(CLAUDE_BASE_BRANCH). 여기도 바로 커밋하면 안 됩니다.
 */
export function workspaceProblem(workspace: Workspace, defaultBranch: string, baseBranch: string): string | null {
  if (!NAME_PATTERN.test(workspace.name)) {
    return "이름은 영문 소문자, 숫자, - 로 40자 안에서 지어 주세요.";
  }
  if (workspace.branch.trim() === "") {
    return "브랜치를 적어 주세요.";
  }
  if (workspace.branch === defaultBranch) {
    return `기본 브랜치(${defaultBranch})에는 Claude 가 바로 커밋하지 않아요. 다른 브랜치를 적어 주세요.`;
  }
  if (workspace.branch === baseBranch) {
    return `기준 브랜치(${baseBranch})에는 Claude 가 바로 커밋하지 않아요. 다른 브랜치를 적어 주세요.`;
  }
  if (workspace.branch === LOG_BRANCH) {
    return `${LOG_BRANCH} 는 대화 기록 브랜치라 쓸 수 없어요. 다른 브랜치를 적어 주세요.`;
  }
  return null;
}

function isRunOf(run: WorkflowRun, workspaceName: string): boolean {
  return run.display_title.startsWith(`claude-workspace ${workspaceName}/`);
}

/**
 * 작업 공간의 실행이 도는 중이거나 줄 서 있으면 그 실행입니다. 한 브랜치에 하나만 돌므로 그동안 보내기를 막습니다.
 * threadId 를 주면 그 대화의 실행만 봅니다. 실행이 첫 차례를 남기기 전에도 바쁨을 알 수 있습니다.
 */
export function busyRun(runs: readonly WorkflowRun[], workspaceName: string, threadId?: string): WorkflowRun | null {
  return runs.find((run: WorkflowRun): boolean => run.status !== "completed" && (threadId === undefined
    ? isRunOf(run, workspaceName)
    : run.display_title === `claude-workspace ${workspaceName}/${threadId}`)) ?? null;
}

/**
 * 차례가 「하는 중」으로 남았지만 실행은 끝났는지 봅니다. 취소나 시간 초과로 역할이 마지막 기록을 못 남긴 경우입니다.
 *
 * @param now - 지금 시각(ms). 실행 목록(최근 30개)에 없는 오래된 실행은 시간으로 판단합니다.
 */
export function isStoppedTurn(turn: Turn, runs: readonly WorkflowRun[], now: number): boolean {
  if (turn.state !== TurnState.RUNNING) {
    return false;
  }
  const run: WorkflowRun | undefined = runs.find((found: WorkflowRun): boolean => found.id === turn.run);
  if (run === undefined) {
    return now - Date.parse(turn.at) > STALE_TURN_MS;
  }
  return run.status === "completed" && now - Date.parse(run.updated_at) > FINISHED_GRACE_MS;
}

/** 대화 가운데 지금 답하는 중인 것이 있는지 봅니다. 실행이 죽어 멈춘 차례는 기다리지 않습니다. */
export function hasRunningThread(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): boolean {
  return threads.some((thread: Thread): boolean => {
    const last: Turn | undefined = thread.turns.at(-1);
    return last !== undefined && last.state === TurnState.RUNNING && !isStoppedTurn(last, runs, now);
  });
}

/** 이 대화의 끝난 실행 가운데 차례를 하나도 남기지 못한 것입니다. 역할이 첫 기록 전에 멈췄습니다. */
export function lostRuns(runs: readonly WorkflowRun[], workspaceName: string, threadId: string, turns: readonly Turn[]): WorkflowRun[] {
  return runs.filter((run: WorkflowRun): boolean => run.display_title === `claude-workspace ${workspaceName}/${threadId}`
    && run.status === "completed" && !turns.some((turn: Turn): boolean => turn.run === run.id));
}

/** 새 대화 id 입니다. 시각을 36진수로 써서 짧고 순서대로 늘어섭니다. */
export function newThreadId(now: number): string {
  return now.toString(36);
}

// 이슈 초안 대화의 답과 요청은 초안을 <issue>, <current-issue> 로 감싼다. 감싼 줄이 붙어 있으면 마크다운이 안쪽 제목과 목록을 글자로 둔다
const DRAFT_TAG_PATTERN: RegExp = /^[ \t]*<(\/?)(issue|current-issue)>[ \t]*$/gm;
const DRAFT_LABELS: Record<string, string> = {
  issue: "이슈 초안",
  "current-issue": "지금 이슈 내용",
};

/**
 * 대화의 요청과 답을 마크다운으로 그릴 수 있게 다듬습니다. 초안 꼬리표는 구분선과 이름표로 바꿉니다.
 *
 * @param text - 역할이 남긴 요청이나 답 원문.
 * @returns MarkdownView 에 넘길 글.
 */
export function turnMarkdown(text: string): string {
  return text.replace(DRAFT_TAG_PATTERN, (_whole: string, closing: string, tag: string): string => (
    closing === "/" ? "\n\n---\n\n" : `\n\n---\n\n**${DRAFT_LABELS[tag]}**\n\n`
  ));
}
