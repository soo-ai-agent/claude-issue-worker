import { readChecklist } from "@/features/dashboard/utils/checklist";
import { findDraftInReply, type IssueDraft, removeCurrentDraft } from "@/features/dashboard/utils/issue-draft";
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

export function getDraftThreadPath(id: string): string {
  return `${NEW_ISSUE_PATH}?thread=${id}`;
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

export function makeDraftSummary(thread: Thread, runs: readonly WorkflowRun[], now: number): DraftSummary {
  const last: Turn | undefined = thread.turns.at(-1);
  const draft: IssueDraft | undefined = thread.turns
    .map((turn: Turn): IssueDraft | null => findDraftInReply(turn.reply))
    .filter((found: IssueDraft | null): found is IssueDraft => found !== null)
    .at(-1);
  const checklistCount: number = draft === undefined ? 0 : readChecklist(draft.body).length;
  const isAnswering: boolean = findUnfinishedDraftRun(runs, thread.id) !== null || isAnsweringDraft(thread.turns, runs, now);
  const isStopped: boolean = last !== undefined && last.state !== TurnState.DONE;
  const state: DraftState = isAnswering ? DraftState.ANSWERING
    : thread.issue !== undefined ? DraftState.HAS_ISSUE
      : isStopped ? DraftState.STOPPED
        : checklistCount > 0 ? DraftState.READY : DraftState.ASKING;
  return {
    id: thread.id,
    label: draft?.title ?? (thread.title || removeCurrentDraft(thread.turns[0]?.prompt ?? "")),
    state: state,
    checklistCount: checklistCount,
    turnCount: thread.turns.length,
    lastAt: last?.at ?? "",
    issueNumber: thread.issue ?? null,
  };
}

export function makeDraftSummaries(threads: readonly Thread[], runs: readonly WorkflowRun[], now: number): DraftSummary[] {
  return threads
    .filter((thread: Thread): boolean => thread.turns.length > 0)
    .map((thread: Thread): DraftSummary => makeDraftSummary(thread, runs, now))
    .toSorted((a: DraftSummary, b: DraftSummary): number => b.lastAt.localeCompare(a.lastAt));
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
  return summaries.filter((summary: DraftSummary): boolean => (summary.state === DraftState.HAS_ISSUE) === (filter === DraftFilter.HAS_ISSUE));
}
