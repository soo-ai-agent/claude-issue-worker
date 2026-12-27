import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { type StageCount, countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
export type FlowStagePanelView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    readonly stageCounts: readonly StageCount[];
    readonly cards: readonly IssueCard[];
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
