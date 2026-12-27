import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { type StageCount, countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import type { Stage, IssueCard } from "@/features/dashboard/types";

export type FlowStagePanelView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      isRefetchError: boolean;
      stageCounts: StageCount[];
      cards: IssueCard[];
    };

export function useFlowStagePanel(stage: Stage): FlowStagePanelView {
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
    stageCounts: countIssuesByStage(cards),
    cards: cards.filter((card) => card.state.stage === stage),
  };
}
