import { boardOptions } from "@/lib/github/board";
import { useQuery } from "@tanstack/react-query";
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
    stageCounts: countIssuesByStage(cards),
    cards: cards.filter((card) => card.state.stage === stage),
  };
}
