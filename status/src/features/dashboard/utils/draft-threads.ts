import { NEW_ISSUE_PATH } from "@/config/paths";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { findUnfinishedDraftRun, isAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { findLastDraft, removeAttachments, type IssueDraft } from "@/features/dashboard/utils/issue-draft";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

export enum DraftState {
  ANSWERING = "answering",
  STOPPED = "stopped",
  ASKING = "asking",
  READY = "ready",
  HAS_ISSUE = "filed",
}

export const DRAFT_STATE_TEXT: Record<DraftState, string> = {
  [DraftState.ANSWERING]: "답하는 중",
  [DraftState.STOPPED]: "멈춤",
  [DraftState.ASKING]: "되묻는 중",
  [DraftState.READY]: "맡길 수 있음",
  [DraftState.HAS_ISSUE]: "이슈로 만듦",
};

export enum DraftFilter {
  OPEN = "open",
  HAS_ISSUE = "filed",
  ALL = "all",
}

export interface DraftSummary {
  id: string;
  label: string;
  state: DraftState;
  checklistCount: number;
  turnCount: number;
  lastAt: string;
  issueNumber: number | null;
}

export function getDraftThreadPath(threadId: string): string {
  return `${NEW_ISSUE_PATH}?thread=${threadId}`;
}

export function makeDraftSummaries(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): DraftSummary[] {
  const startedThreads: Thread[] = threads.filter((thread: Thread): boolean => thread.turns.length > 0);
  const summaries: DraftSummary[] = startedThreads.map((thread: Thread): DraftSummary => makeDraftSummary(thread, runs, now));
  return summaries.toSorted((left: DraftSummary, right: DraftSummary): number => right.lastAt.localeCompare(left.lastAt));
}

function makeDraftSummary(thread: Thread, runs: readonly WorkflowRun[], now: number): DraftSummary {
  const firstTurn: Turn = thread.turns[0];
  const lastTurn: Turn = thread.turns[thread.turns.length - 1];
  const draft: IssueDraft | undefined = findLastDraft(thread.turns)?.draft;
  const checklistCount: number = draft === undefined ? 0 : readChecklist(draft.body).length;
  const threadTitle: string = thread.title || removeAttachments(firstTurn.prompt);
  return {
    id: thread.id,
    label: draft?.title ?? threadTitle,
    state: getDraftState(thread, runs, now, checklistCount),
    checklistCount,
    turnCount: thread.turns.length,
    lastAt: lastTurn.at,
    issueNumber: thread.issue ?? null,
  };
}

function getDraftState(thread: Thread, runs: readonly WorkflowRun[], now: number, checklistCount: number): DraftState {
  const hasUnfinishedRun: boolean = findUnfinishedDraftRun(runs, thread.id) !== null;
  if (hasUnfinishedRun || isAnsweringDraft(thread.turns, runs, now)) {
    return DraftState.ANSWERING;
  }
  if (thread.issue !== undefined) {
    return DraftState.HAS_ISSUE;
  }
  const lastTurn: Turn = thread.turns[thread.turns.length - 1];
  if (lastTurn.state !== TurnState.DONE) {
    return DraftState.STOPPED;
  }
  return checklistCount > 0 ? DraftState.READY : DraftState.ASKING;
}

export function filterDrafts(drafts: DraftSummary[], filter: DraftFilter): DraftSummary[] {
  if (filter === DraftFilter.HAS_ISSUE) {
    return drafts.filter((draft: DraftSummary): boolean => draft.state === DraftState.HAS_ISSUE);
  }
  if (filter === DraftFilter.OPEN) {
    return drafts.filter((draft: DraftSummary): boolean => draft.state !== DraftState.HAS_ISSUE);
  }
  return drafts;
}

// 답하는 중인 대화는 지워도 실행이 끝날 때 기록을 다시 써서 되살아난다
export function canRemoveDraft(draft: DraftSummary): boolean {
  return draft.state !== DraftState.ANSWERING;
}
