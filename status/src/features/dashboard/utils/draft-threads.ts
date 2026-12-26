import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { draftOfReply, type IssueDraft, spokenPart } from "@/features/dashboard/utils/issue-draft";
import { busyDraftRun, isAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { NEW_ISSUE_PATH } from "@/config/paths";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { StatusTone } from "@/types/status-tone";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

/** 이슈 초안 대화가 어디까지 왔는지입니다. */
export enum DraftState {
  // Claude 가 답하는 중이거나 실행이 줄 서 있다. 이때 지우면 실행이 끝날 때 기록이 되살아난다
  ANSWERING = "answering",
  // 마지막 차례가 실패했거나 중간에 멈췄다
  STOPPED = "stopped",
  // 아직 완료 기준이 있는 초안이 없다. Claude 가 되묻는 중
  ASKING = "asking",
  // 완료 기준이 있는 초안이 있어 이슈로 맡길 수 있다
  READY = "ready",
  // 이 대화로 이슈를 만들었다
  FILED = "filed",
}

export const DRAFT_STATE_TEXT: Record<DraftState, string> = {
  [DraftState.ANSWERING]: "답하는 중",
  [DraftState.STOPPED]: "멈춤",
  [DraftState.ASKING]: "되묻는 중",
  [DraftState.READY]: "맡길 수 있음",
  [DraftState.FILED]: "이슈로 만듦",
};

export const DRAFT_STATE_TONE: Record<DraftState, StatusTone> = {
  [DraftState.ANSWERING]: StatusTone.RUNNING,
  [DraftState.STOPPED]: StatusTone.FAILED,
  [DraftState.ASKING]: StatusTone.WAITING,
  [DraftState.READY]: StatusTone.OK,
  [DraftState.FILED]: StatusTone.DONE,
};

/** 초안 대화를 여는 주소입니다. 새 이슈 화면이 ?thread= 로 그 대화를 이어 갑니다. */
export function draftThreadPath(id: string): string {
  return `${NEW_ISSUE_PATH}?thread=${id}`;
}

export interface DraftSummary {
  readonly id: string;
  readonly label: string;
  readonly state: DraftState;
  readonly checklist: number;
  readonly turns: number;
  readonly lastAt: string;
  readonly issue: number | null;
}

export function summarizeDraft(thread: Thread, runs: readonly WorkflowRun[], now: number): DraftSummary {
  const last: Turn | undefined = thread.turns.at(-1);
  const draft: IssueDraft | undefined = thread.turns
    .map((turn: Turn): IssueDraft | null => draftOfReply(turn.reply))
    .filter((found: IssueDraft | null): found is IssueDraft => found !== null)
    .at(-1);
  const checklist: number = draft === undefined ? 0 : doneChecklist(draft.body).length;
  const isAnswering: boolean = busyDraftRun(runs, thread.id) !== null || isAnsweringDraft(thread.turns, runs, now);
  const isStopped: boolean = last !== undefined && last.state !== TurnState.DONE;
  const state: DraftState = isAnswering ? DraftState.ANSWERING
    : thread.issue !== undefined ? DraftState.FILED
      : isStopped ? DraftState.STOPPED
        : checklist > 0 ? DraftState.READY : DraftState.ASKING;
  return {
    id: thread.id,
    // 초안을 받았으면 초안 제목, 아니면 처음 한 말로 부른다
    label: draft?.title ?? (thread.title || spokenPart(thread.turns[0]?.prompt ?? "")),
    state: state,
    checklist: checklist,
    turns: thread.turns.length,
    lastAt: last?.at ?? "",
    issue: thread.issue ?? null,
  };
}

/** 차례가 있는 대화만 최근 순으로 요약합니다. */
export function summarizeDrafts(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): DraftSummary[] {
  return threads
    .filter((thread: Thread): boolean => thread.turns.length > 0)
    .map((thread: Thread): DraftSummary => summarizeDraft(thread, runs, now))
    .toSorted((a: DraftSummary, b: DraftSummary): number => b.lastAt.localeCompare(a.lastAt));
}

/** 초안 대화 목록에서 고를 수 있는 보기입니다. */
export enum DraftFilter {
  OPEN = "open",
  FILED = "filed",
  ALL = "all",
}

/** 이 보기에 드는 대화만 고릅니다. */
export function filterDrafts(summaries: readonly DraftSummary[], filter: DraftFilter): DraftSummary[] {
  if (filter === DraftFilter.ALL) {
    return [...summaries];
  }
  return summaries.filter((summary: DraftSummary): boolean => (summary.state === DraftState.FILED) === (filter === DraftFilter.FILED));
}
