import { readChecklist } from "@/features/dashboard/utils/checklist";
import { findLastDraft, type IssueDraft, removeCurrentDraft } from "@/features/dashboard/utils/issue-draft";
import { findUnfinishedDraftRun, isAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { NEW_ISSUE_PATH } from "@/config/paths";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { StatusTone } from "@/types/status-tone";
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

export const DRAFT_STATE_TONE: Record<DraftState, StatusTone> = {
  [DraftState.ANSWERING]: StatusTone.RUNNING,
  [DraftState.STOPPED]: StatusTone.FAILED,
  [DraftState.ASKING]: StatusTone.WAITING,
  [DraftState.READY]: StatusTone.OK,
  [DraftState.HAS_ISSUE]: StatusTone.DONE,
};

export function getDraftThreadPath(threadId: string): string {
  return `${NEW_ISSUE_PATH}?thread=${threadId}`;
}

export interface DraftSummary {
  readonly id: string;
  readonly label: string;
  readonly state: DraftState;
  readonly checklistCount: number;
  readonly turnCount: number;
  readonly lastAt: string;
  readonly issueNumber: number | null;
}

function getDraftState(thread: Thread, runs: readonly WorkflowRun[], now: number, checklistCount: number): DraftState {
  if (findUnfinishedDraftRun(runs, thread.id) !== null || isAnsweringDraft(thread.turns, runs, now)) {
    return DraftState.ANSWERING;
  }
  if (thread.issue !== undefined) {
    return DraftState.HAS_ISSUE;
  }
  const lastTurn: Turn | null = thread.turns.at(-1) ?? null;
  if (lastTurn !== null && lastTurn.state !== TurnState.DONE) {
    return DraftState.STOPPED;
  }
  if (checklistCount > 0) {
    return DraftState.READY;
  }
  return DraftState.ASKING;
}

export function makeDraftSummary(thread: Thread, runs: readonly WorkflowRun[], now: number): DraftSummary {
  const draft: IssueDraft | null = findLastDraft(thread.turns)?.draft ?? null;
  const checklistCount: number = draft === null ? 0 : readChecklist(draft.body).length;
  const firstPrompt: string = removeCurrentDraft(thread.turns[0]?.prompt ?? "");
  return {
    id: thread.id,
    label: draft?.title ?? (thread.title || firstPrompt),
    state: getDraftState(thread, runs, now, checklistCount),
    checklistCount: checklistCount,
    turnCount: thread.turns.length,
    lastAt: thread.turns.at(-1)?.at ?? "",
    issueNumber: thread.issue ?? null,
  };
}

export function makeDraftSummaries(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): DraftSummary[] {
  return threads
    .filter((thread: Thread): boolean => thread.turns.length > 0)
    .map((thread: Thread): DraftSummary => makeDraftSummary(thread, runs, now))
    .toSorted((left: DraftSummary, right: DraftSummary): number => right.lastAt.localeCompare(left.lastAt));
}

export enum DraftFilter {
  OPEN = "open",
  HAS_ISSUE = "filed",
  ALL = "all",
}

export function filterDrafts(summaries: readonly DraftSummary[], filter: DraftFilter): DraftSummary[] {
  if (filter === DraftFilter.ALL) {
    return [...summaries];
  }
  const wantsIssue: boolean = filter === DraftFilter.HAS_ISSUE;
  return summaries.filter((summary: DraftSummary): boolean => (summary.state === DraftState.HAS_ISSUE) === wantsIssue);
}
