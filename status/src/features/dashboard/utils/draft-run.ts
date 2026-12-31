import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { STUCK_TURN_MS, WAIT_AFTER_FINISH_MS } from "@/config/refresh-interval";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

export function findUnfinishedDraftRun(runs: readonly WorkflowRun[], threadId: string): WorkflowRun | null {
  const draftRuns: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => isRunOfDraft(run, threadId));
  return draftRuns.find((run: WorkflowRun): boolean => run.status !== "completed") ?? null;
}

export function getRunsWithoutReply(runs: readonly WorkflowRun[], threadId: string, turns: readonly Turn[], now: number): WorkflowRun[] {
  const repliedRunIds: number[] = turns.map((turn: Turn): number => turn.run);
  const finishedRuns: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => isRunOfDraft(run, threadId) && isFinishWaitOver(run, now));
  return finishedRuns.filter((run: WorkflowRun): boolean => !repliedRunIds.includes(run.id));
}

interface DraftProgress {
  threadId: string;
  runs: WorkflowRun[];
  turns: Turn[];
  now: number;
  isSending: boolean;
  isWaiting: boolean;
}

export function findDraftProgressText(progress: DraftProgress): string | null {
  const { threadId, runs, turns, now, isSending, isWaiting }: DraftProgress = progress;
  if (isSending) {
    return "1/4 단계 · 요청을 GitHub 에 보내는 중이에요.";
  }
  const run: WorkflowRun | null = findUnfinishedDraftRun(runs, threadId) ?? findRunBeforeReply(progress);
  if (run === null) {
    return isWaiting ? "2/4 단계 · 요청을 보냈어요. GitHub 이 실행을 만드는 중이에요." : null;
  }
  const turn: Turn | undefined = turns.find((savedTurn: Turn): boolean => savedTurn.run === run.id);
  if (turn !== undefined && isAnsweringDraft([turn], runs, now)) {
    return null;
  }
  if (run.status === "completed") {
    return "실행이 끝났어요. 답이 왔는지 확인하는 중이에요.";
  }
  if (run.status !== "in_progress") {
    return "2/4 단계 · GitHub 이 실행할 컴퓨터를 찾는 중이에요. 붐비면 몇 분 걸려요.";
  }
  if (turn !== undefined) {
    return "실행을 마무리하는 중이에요. 끝나면 다음 말을 보낼 수 있어요.";
  }
  return "3/4 단계 · 실행이 시작됐어요. 코드와 Claude 를 내려받는 중이에요. 30초쯤 걸려요.";
}

function findRunBeforeReply({ threadId, runs, turns, now }: DraftProgress): WorkflowRun | null {
  const repliedRunIds: number[] = turns.map((turn: Turn): number => turn.run);
  const runsBeforeReply: WorkflowRun[] = runs.filter((run: WorkflowRun): boolean => isRunOfDraft(run, threadId) && !repliedRunIds.includes(run.id));
  return runsBeforeReply.find((run: WorkflowRun): boolean => !isFinishWaitOver(run, now)) ?? null;
}

export function hasAnsweringDraft(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): boolean {
  return threads.some((thread: Thread): boolean => isAnsweringDraft(thread.turns, runs, now));
}

export function isAnsweringDraft(turns: readonly Turn[], runs: readonly WorkflowRun[], now: number): boolean {
  const lastTurn: Turn | undefined = turns.at(-1);
  if (lastTurn === undefined || lastTurn.state !== TurnState.RUNNING) {
    return false;
  }
  return !isStoppedDraftTurn(lastTurn, runs, now);
}

export function isStoppedDraftTurn(turn: Turn, runs: readonly WorkflowRun[], now: number): boolean {
  if (turn.state !== TurnState.RUNNING) {
    return false;
  }
  const turnRun: WorkflowRun | undefined = runs.find((run: WorkflowRun): boolean => run.id === turn.run);
  if (turnRun === undefined) {
    return now - Date.parse(turn.at) > STUCK_TURN_MS;
  }
  return isFinishWaitOver(turnRun, now);
}

function isRunOfDraft(run: WorkflowRun, threadId: string): boolean {
  return run.display_title === `claude-workspace ${ISSUE_DRAFT_WORKSPACE}/${threadId}`;
}

// 실행이 끝나도 답이 기록에 적히기까지 조금 걸린다
function isFinishWaitOver(run: WorkflowRun, now: number): boolean {
  return run.status === "completed" && now - Date.parse(run.updated_at) > WAIT_AFTER_FINISH_MS;
}

export function makeDraftThreadId(now: number): string {
  return now.toString(36);
}

// 주소에서 온 값이 파일 경로와 실행 입력에 들어가므로 다른 모양은 받지 않는다. 맞는 예: mjk3x1a2
const THREAD_ID_PATTERN: RegExp = /^[a-z0-9]{1,16}$/;

export function readDraftThreadId(param: string | null): string | null {
  if (param !== null && THREAD_ID_PATTERN.test(param)) {
    return param;
  }
  return null;
}
