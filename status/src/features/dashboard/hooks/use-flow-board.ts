import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { FlowColumnView } from "@/features/dashboard/types/flow-column-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { FLOW_STAGES, makeIssueCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

const RECENT_CLOSED_COUNT: number = 3;
const COLUMN_STAGES: readonly Stage[] = [...FLOW_STAGES.slice(0, -1), Stage.PERSON, Stage.CLOSED];

export type FlowBoardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly isRefetchError: boolean; readonly columns: readonly FlowColumnView[] };

function makeColumn(stage: Stage, cards: readonly IssueCard[]): FlowColumnView {
  const stageCards: IssueCard[] = cards.filter((card: IssueCard): boolean => card.state.stage === stage);
  return { stage: stage, totalCount: stageCards.length, cards: stage === Stage.CLOSED ? stageCards.slice(0, RECENT_CLOSED_COUNT) : stageCards };
}

export function useFlowBoard(): FlowBoardView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards: IssueCard[] = makeIssueCards(boardQuery.data);
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    columns: COLUMN_STAGES.map((stage: Stage): FlowColumnView => makeColumn(stage, cards)),
  };
}
