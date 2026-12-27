import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { FlowColumnView } from "@/features/dashboard/types/flow-column-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { FLOW_STAGES, makeIssueCards } from "@/features/dashboard/utils/stage";
const RECENT_CLOSED_COUNT = 3;
const COLUMN_STAGES: readonly Stage[] = [...FLOW_STAGES.slice(0, -1), Stage.PERSON, Stage.CLOSED];

export type FlowBoardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly isRefetchError: boolean; readonly columns: readonly FlowColumnView[] };

function makeColumn(stage: Stage, cards: readonly IssueCard[]): FlowColumnView {
  const stageCards = cards.filter((card) => card.state.stage === stage);
  return { stage: stage, totalCount: stageCards.length, cards: stage === Stage.CLOSED ? stageCards.slice(0, RECENT_CLOSED_COUNT) : stageCards };
}

export function useFlowBoard(): FlowBoardView {
  const boardQuery = useGetBoard();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards = makeIssueCards(boardQuery.data);
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    columns: COLUMN_STAGES.map((stage) => makeColumn(stage, cards)),
  };
}
