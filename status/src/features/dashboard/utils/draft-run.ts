import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { STUCK_TURN_MS, WAIT_AFTER_FINISH_MS } from "@/config/refresh-interval";
import type { WorkflowRun } from "@/types/github";
import { type Thread, type Turn, TurnState } from "@/types/shared";

// 이 대화가 맡긴 실행 가운데 아직 끝나지 않은 것
export function findUnfinishedDraftRun(runs: WorkflowRun[], threadId: string): WorkflowRun | null {
  const draftRuns = runs.filter((run) => isRunOfDraft(run, threadId));
  return draftRuns.find((run) => run.status !== "completed") ?? null;
}

// 끝났는데도 대화에 아무 말도 남기지 못한 실행들
export function getRunsWithoutReply(
  runs: WorkflowRun[],
  threadId: string,
  turns: Turn[],
  now: number,
): WorkflowRun[] {
  const repliedRunIds = turns.map((turn) => turn.run);
  const finishedRuns = runs.filter(
    (run) => isRunOfDraft(run, threadId) && isFinishWaitOver(run, now),
  );
  return finishedRuns.filter((run) => !repliedRunIds.includes(run.id));
}

export function hasAnsweringDraft(threads: Thread[], runs: WorkflowRun[], now: number): boolean {
  return threads.some((thread) => isAnsweringDraft(thread.turns, runs, now));
}

export function isAnsweringDraft(turns: Turn[], runs: WorkflowRun[], now: number): boolean {
  const lastTurn = turns.at(-1);
  if (lastTurn === undefined || lastTurn.state !== TurnState.RUNNING) {
    return false;
  }
  return !isStoppedDraftTurn(lastTurn, runs, now);
}

// 기록에는 「하는 중」이지만 실제로는 실행이 멈춘 말인가
export function isStoppedDraftTurn(turn: Turn, runs: WorkflowRun[], now: number): boolean {
  if (turn.state !== TurnState.RUNNING) {
    return false;
  }
  const turnRun = runs.find((run) => run.id === turn.run);
  if (turnRun === undefined) {
    return now - Date.parse(turn.at) > STUCK_TURN_MS;
  }
  return isFinishWaitOver(turnRun, now);
}

function isRunOfDraft(run: WorkflowRun, threadId: string): boolean {
  return run.display_title === `claude-workspace ${ISSUE_DRAFT_WORKSPACE}/${threadId}`;
}

// 실행이 끝나도 답이 기록에 적히기까지 조금 걸려서, 그만큼 기다렸는지 본다
function isFinishWaitOver(run: WorkflowRun, now: number): boolean {
  return run.status === "completed" && now - Date.parse(run.updated_at) > WAIT_AFTER_FINISH_MS;
}

// 시각을 0~9, a~z 로 줄여 적는다. 예: mjk3x1a2
export function makeDraftThreadId(now: number): string {
  return now.toString(36);
}

// 주소에서 온 값이 파일 경로와 실행 입력에 들어가므로 다른 모양은 받지 않는다. 맞는 예: mjk3x1a2
const THREAD_ID_PATTERN = /^[a-z0-9]{1,16}$/;

export function readDraftThreadId(param: string | null): string | null {
  if (param !== null && THREAD_ID_PATTERN.test(param)) {
    return param;
  }
  return null;
}
