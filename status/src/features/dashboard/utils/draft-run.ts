import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { WAIT_AFTER_FINISH_MS, STUCK_TURN_MS } from "@/config/refresh-interval";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

function isRunOfDraft(run: WorkflowRun, threadId: string): boolean {
  return run.display_title === `claude-workspace ${ISSUE_DRAFT_WORKSPACE}/${threadId}`;
}

export function findUnfinishedDraftRun(runs: readonly WorkflowRun[], threadId: string): WorkflowRun | null {
  return runs.find((run: WorkflowRun): boolean => run.status !== "completed" && isRunOfDraft(run, threadId)) ?? null;
}

function isFinishWaitOver(run: WorkflowRun, now: number): boolean {
  return run.status === "completed" && now - Date.parse(run.updated_at) > WAIT_AFTER_FINISH_MS;
}

export function isStoppedDraftTurn(turn: Turn, runs: readonly WorkflowRun[], now: number): boolean {
  if (turn.state !== TurnState.RUNNING) {
    return false;
  }
  const run: WorkflowRun | null = runs.find((found: WorkflowRun): boolean => found.id === turn.run) ?? null;
  if (run === null) {
    return now - Date.parse(turn.at) > STUCK_TURN_MS;
  }
  return isFinishWaitOver(run, now);
}

export function isAnsweringDraft(turns: readonly Turn[], runs: readonly WorkflowRun[], now: number): boolean {
  const last: Turn | null = turns.at(-1) ?? null;
  return last !== null && last.state === TurnState.RUNNING && !isStoppedDraftTurn(last, runs, now);
}

export function hasAnsweringDraft(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): boolean {
  return threads.some((thread: Thread): boolean => isAnsweringDraft(thread.turns, runs, now));
}

export function getRunsWithoutReply(runs: readonly WorkflowRun[], threadId: string, turns: readonly Turn[], now: number): WorkflowRun[] {
  const runsWithReply: Set<number> = new Set(turns.map((turn: Turn): number => turn.run));
  return runs.filter((run: WorkflowRun): boolean => isRunOfDraft(run, threadId) && isFinishWaitOver(run, now) && !runsWithReply.has(run.id));
}

export function makeDraftThreadId(now: number): string {
  return now.toString(36);
}

// 주소에서 온 값이 파일 경로와 실행 입력에 들어가므로 다른 모양은 받지 않는다.
const THREAD_ID_PATTERN: RegExp = /^[a-z0-9]{1,16}$/;

export function readDraftThreadId(param: string | null): string | null {
  return param !== null && THREAD_ID_PATTERN.test(param) ? param : null;
}
