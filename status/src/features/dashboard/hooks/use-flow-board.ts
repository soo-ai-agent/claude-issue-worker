import { boardOptions } from "@/lib/github/board";
import { useQuery } from "@tanstack/react-query";
import { FLOW_STAGES, makeIssueCards } from "@/features/dashboard/utils/stage";
import { type FlowColumnView, Stage, type IssueCard } from "@/features/dashboard/types";

const RECENT_CLOSED_COUNT = 3;
const COLUMN_STAGES: Stage[] = [...FLOW_STAGES.slice(0, -1), Stage.PERSON, Stage.CLOSED];

export type FlowBoardView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; isRefetchError: boolean; columns: FlowColumnView[] };

function makeColumn(stage: Stage, cards: IssueCard[]): FlowColumnView {
  const stageCards = cards.filter((card) => card.state.stage === stage);
  return {
    stage,
    totalCount: stageCards.length,
    cards: stage === Stage.CLOSED ? stageCards.slice(0, RECENT_CLOSED_COUNT) : stageCards,
  };
}

export function useFlowBoard(): FlowBoardView {
  const boardQuery = useQuery(boardOptions());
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
