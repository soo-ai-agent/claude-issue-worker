import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { type StageCount, countIssuesByStage } from "@/features/dashboard/utils/flow-stage";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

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
    stageCounts: countIssuesByStage(cards),
    cards: cards.filter((card: IssueCard): boolean => card.state.stage === stage),
  };
}
