import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { FINISHED_GRACE_MS, STALE_TURN_MS } from "@/config/refresh-interval";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

// 초안 대화도 작업 공간 워크플로로 돈다. 기능끼리는 import 하지 않아, workspace 기능의 같은 판단을 초안 대화만 보게 줄여 여기에 둔다

function isRunOfDraft(run: WorkflowRun, threadId: string): boolean {
  return run.display_title === `claude-workspace ${ISSUE_DRAFT_WORKSPACE}/${threadId}`;
}

/** 초안 대화의 실행이 도는 중이거나 줄 서 있으면 그 실행입니다. 실행이 첫 차례를 남기기 전에도 바쁨을 알 수 있어요. */
export function busyDraftRun(runs: readonly WorkflowRun[], threadId: string): WorkflowRun | null {
  return runs.find((run: WorkflowRun): boolean => run.status !== "completed" && isRunOfDraft(run, threadId)) ?? null;
}

/**
 * 차례가 「하는 중」으로 남았지만 실행은 끝났는지 봅니다. 취소나 시간 초과로 역할이 마지막 기록을 못 남긴 경우입니다.
 *
 * @param now - 지금 시각(ms). 실행 목록(최근 30개)에 없는 오래된 실행은 시간으로 판단합니다.
 */
export function isStoppedDraftTurn(turn: Turn, runs: readonly WorkflowRun[], now: number): boolean {
  if (turn.state !== TurnState.RUNNING) {
    return false;
  }
  const run: WorkflowRun | null = runs.find((found: WorkflowRun): boolean => found.id === turn.run) ?? null;
  if (run === null) {
    return now - Date.parse(turn.at) > STALE_TURN_MS;
  }
  return run.status === "completed" && now - Date.parse(run.updated_at) > FINISHED_GRACE_MS;
}

/** 마지막 차례에 지금 답하는 중인지 봅니다. 실행이 죽어 멈춘 차례는 답하는 중이 아니에요. */
export function isAnsweringDraft(turns: readonly Turn[], runs: readonly WorkflowRun[], now: number): boolean {
  const last: Turn | null = turns.at(-1) ?? null;
  return last !== null && last.state === TurnState.RUNNING && !isStoppedDraftTurn(last, runs, now);
}

/** 대화 가운데 지금 답하는 중인 것이 있는지 봅니다. */
export function hasAnsweringDraft(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): boolean {
  return threads.some((thread: Thread): boolean => isAnsweringDraft(thread.turns, runs, now));
}

/**
 * 이 대화의 끝난 실행 가운데 차례를 하나도 남기지 못한 것입니다. 역할이 첫 기록 전에 멈췄습니다.
 * 막 끝난 실행은 대화를 한 번 더 읽을 때까지 잃은 것으로 보지 않아요.
 */
export function lostDraftRuns(runs: readonly WorkflowRun[], threadId: string, turns: readonly Turn[], now: number): WorkflowRun[] {
  return runs.filter((run: WorkflowRun): boolean => isRunOfDraft(run, threadId) && run.status === "completed"
    && !turns.some((turn: Turn): boolean => turn.run === run.id) && now - Date.parse(run.updated_at) > FINISHED_GRACE_MS);
}

/** 새 대화 id 입니다. 시각을 36진수로 써서 짧고 순서대로 늘어섭니다. */
export function newDraftThreadId(now: number): string {
  return now.toString(36);
}

// 주소의 thread 는 기록 파일 경로와 실행 입력에 들어가므로 newDraftThreadId 모양만 받는다
const THREAD_ID: RegExp = /^[a-z0-9]{1,16}$/;

/** 주소에 적힌 대화 id 입니다. 없거나 모양이 다르면 null 이에요. */
export function draftThreadIdOf(param: string | null): string | null {
  return param !== null && THREAD_ID.test(param) ? param : null;
}
