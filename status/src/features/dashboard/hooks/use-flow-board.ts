import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { FlowColumnView } from "@/features/dashboard/types/flow-column-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { FLOW_STAGES, createCards } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

// 닫힘 열은 최근 것만 그려 진행 중인 열이 묻히지 않게 한다. 홈의 최근 끝난 일 수와 같다
const RECENT_CLOSED_COUNT: number = 3;
// 멈춰서 사람이 봐야 하는 이슈도 보드에서 빠지지 않게 닫힘 앞에 둔다
const COLUMNS: readonly Stage[] = [...FLOW_STAGES.slice(0, -1), Stage.PERSON, Stage.CLOSED];

export type FlowBoardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly isRefetchError: boolean; readonly columns: readonly FlowColumnView[] };

function columnOf(stage: Stage, cards: readonly IssueCard[]): FlowColumnView {
  const stageCards: IssueCard[] = cards.filter((card: IssueCard): boolean => card.state.stage === stage);
  return { stage: stage, count: stageCards.length, cards: stage === Stage.CLOSED ? stageCards.slice(0, RECENT_CLOSED_COUNT) : stageCards };
}

/** 이슈를 단계마다 한 열로 모은 보드가 그릴 값입니다. */
export function useFlowBoard(): FlowBoardView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards: IssueCard[] = createCards(boardQuery.data);
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    columns: COLUMNS.map((stage: Stage): FlowColumnView => columnOf(stage, cards)),
  };
}
