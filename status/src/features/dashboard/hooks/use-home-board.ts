import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { type StageCount, countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { type HomeHeadline, makeHomeHeadline } from "@/features/dashboard/utils/home";
import { makeNowLines } from "@/features/dashboard/utils/now";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { ACTIVE_STAGES, makeIssueCards } from "@/features/dashboard/utils/stage";
const RECENT_DONE_COUNT = 3;

export type HomeBoardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    readonly headline: HomeHeadline;
    readonly lastRunParts: readonly string[] | null;
    readonly isAutomationOn: boolean | null;
    readonly todos: readonly PersonTodoItem[];
    readonly stageCounts: readonly StageCount[];
    readonly activeCards: readonly IssueCard[];
    readonly waitingCards: readonly IssueCard[];
    readonly doneCards: readonly IssueCard[];
  };

function filterCardsByStage(cards: readonly IssueCard[], stages: readonly Stage[]): IssueCard[] {
  return cards.filter((card) => stages.includes(card.state.stage));
}

export function useHomeBoard(): HomeBoardView {
  const boardQuery = useGetBoard();
  const workflowQuery = useGetDispatchWorkflow();
  const personGuides = usePersonGuides();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards = makeIssueCards(boardQuery.data);
  const isAutomationOn = workflowQuery.isSuccess ? workflowQuery.data.state === "active" : null;
  const idleLine = makeNowLines(cards, boardQuery.data.runs).find((line) => line.issueNumber === null) ?? null;
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    headline: makeHomeHeadline(cards, isAutomationOn),
    lastRunParts: idleLine?.lastRunTexts ?? null,
    isAutomationOn: isAutomationOn,
    todos: makePersonTodoItems(filterCardsByStage(cards, [Stage.PERSON, Stage.MERGE]), personGuides),
    stageCounts: countIssuesByStage(cards),
    activeCards: filterCardsByStage(cards, ACTIVE_STAGES),
    waitingCards: filterCardsByStage(cards, [Stage.QUEUE]),
    doneCards: filterCardsByStage(cards, [Stage.CLOSED]).slice(0, RECENT_DONE_COUNT),
  };
}
