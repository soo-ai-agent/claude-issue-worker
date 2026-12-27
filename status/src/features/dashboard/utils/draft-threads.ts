import { NEW_ISSUE_PATH } from "@/config/paths";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { findUnfinishedDraftRun, isAnsweringDraft } from "@/features/dashboard/utils/draft-run";
import { findLastDraft, removeCurrentDraft } from "@/features/dashboard/utils/issue-draft";
import type { WorkflowRun } from "@/types/github";
import { type Thread, TurnState } from "@/types/shared";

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

// 대화마다 목록의 한 줄에 보일 것을 뽑아, 최근 대화부터 둔다
export function makeDraftSummaries(
  threads: Thread[],
  runs: WorkflowRun[],
  now: number,
): DraftSummary[] {
  const startedThreads = threads.filter((thread) => thread.turns.length > 0);
  const summaries = startedThreads.map((thread) => makeDraftSummary(thread, runs, now));
  return summaries.toSorted((left, right) => right.lastAt.localeCompare(left.lastAt));
}

function makeDraftSummary(thread: Thread, runs: WorkflowRun[], now: number): DraftSummary {
  const firstTurn = thread.turns[0];
  const lastTurn = thread.turns[thread.turns.length - 1];
  const draft = findLastDraft(thread.turns)?.draft;
  const checklistCount = draft === undefined ? 0 : readChecklist(draft.body).length;
  // 초안의 제목, 대화의 제목, 처음 한 말 가운데 먼저 있는 것을 이름으로 쓴다
  const threadTitle = thread.title || removeCurrentDraft(firstTurn.prompt);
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

function getDraftState(
  thread: Thread,
  runs: WorkflowRun[],
  now: number,
  checklistCount: number,
): DraftState {
  const hasUnfinishedRun = findUnfinishedDraftRun(runs, thread.id) !== null;
  if (hasUnfinishedRun || isAnsweringDraft(thread.turns, runs, now)) {
    return DraftState.ANSWERING;
  }
  if (thread.issue !== undefined) {
    return DraftState.HAS_ISSUE;
  }
  const lastTurn = thread.turns[thread.turns.length - 1];
  if (lastTurn.state !== TurnState.DONE) {
    return DraftState.STOPPED;
  }
  return checklistCount > 0 ? DraftState.READY : DraftState.ASKING;
}

export function filterDrafts(drafts: DraftSummary[], filter: DraftFilter): DraftSummary[] {
  if (filter === DraftFilter.HAS_ISSUE) {
    return drafts.filter((draft) => draft.state === DraftState.HAS_ISSUE);
  }
  if (filter === DraftFilter.OPEN) {
    return drafts.filter((draft) => draft.state !== DraftState.HAS_ISSUE);
  }
  return drafts;
}

// 답하는 중인 대화는 지워도 실행이 끝날 때 기록을 다시 써서 되살아난다
export function canRemoveDraft(draft: DraftSummary): boolean {
  return draft.state !== DraftState.ANSWERING;
}
