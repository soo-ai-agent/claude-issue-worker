import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDispatchWorkflow } from "@/features/dashboard/hooks/use-get-dispatch-workflow";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { type StageCount, stageCounts } from "@/features/dashboard/utils/flow-stage";
import { type HomeHeadline, homeHeadline } from "@/features/dashboard/utils/home";
import { type NowLine, nowLines } from "@/features/dashboard/utils/now";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";
import { personTodoItems } from "@/features/dashboard/utils/person-guides";
import { ACTIVE_STAGES, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";
import type { Workflow } from "@/types/github/workflow";

const RECENT_DONE_COUNT: number = 3;

export type HomeBoardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    readonly headline: HomeHeadline;
    readonly lastRun: readonly string[] | null;
    readonly isAutomationOn: boolean | null;
    readonly todos: readonly PersonTodoItem[];
    readonly stageCounts: readonly StageCount[];
    readonly active: readonly IssueCard[];
    readonly queue: readonly IssueCard[];
    readonly done: readonly IssueCard[];
  };

function cardsOfStages(cards: readonly IssueCard[], stages: readonly Stage[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => stages.includes(card.state.stage));
}

export function useHomeBoard(): HomeBoardView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const workflowQuery: UseQueryResult<Workflow, Error> = useGetDispatchWorkflow();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = usePersonGuides();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards: IssueCard[] = createCards(boardQuery.data);
  const isAutomationOn: boolean | null = workflowQuery.isSuccess ? workflowQuery.data.state === "active" : null;
  const idle: NowLine | null = nowLines(cards, boardQuery.data.runs).find((line: NowLine): boolean => line.issueNumber === null) ?? null;
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    headline: homeHeadline(cards, isAutomationOn),
    lastRun: idle?.lastRun ?? null,
    isAutomationOn: isAutomationOn,
    todos: personTodoItems(cardsOfStages(cards, [Stage.PERSON, Stage.MERGE]), persons),
    stageCounts: stageCounts(cards),
    active: cardsOfStages(cards, ACTIVE_STAGES),
    queue: cardsOfStages(cards, [Stage.QUEUE]),
    done: cardsOfStages(cards, [Stage.CLOSED]).slice(0, RECENT_DONE_COUNT),
  };
}
