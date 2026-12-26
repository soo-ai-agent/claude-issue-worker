import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { createCards, personItems } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";
import type { Thread } from "@/types/thread";

export interface IssuesHeaderView {
  // 열자마자 현황을 알게 열린/닫힌 수로 쓴 한 문장
  readonly summary: string;
  // 사람이 봐야 하는 이슈 수. 보드를 못 읽으면 0
  readonly personCount: number;
  // 아직 이슈로 만들지 않은 초안 대화 수. 못 읽으면 0
  readonly openDraftCount: number;
}

function isOpenDraft(thread: Thread): boolean {
  return thread.turns.length > 0 && thread.issue === undefined;
}

/** 이슈 메뉴의 머리말과 탭이 그릴 값입니다. 수는 보조 정보라 읽는 중이거나 못 읽어도 머리말은 그려요. */
export function useIssuesHeader(): IssuesHeaderView {
  const threadsQuery: UseQueryResult<readonly Thread[], Error> = useGetDraftThreads();
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const openDraftCount: number = (threadsQuery.data ?? []).filter(isOpenDraft).length;
  if (boardQuery.data === undefined) {
    return { summary: "Claude 에게 맡긴 이슈예요.", personCount: 0, openDraftCount: openDraftCount };
  }
  const cards: IssueCard[] = createCards(boardQuery.data);
  const openCount: number = cards.filter((card: IssueCard): boolean => card.state.stage !== Stage.CLOSED).length;
  return {
    summary: `열린 이슈 ${openCount}개, 닫힌 이슈 ${cards.length - openCount}개예요.`,
    personCount: personItems(cards).length,
    openDraftCount: openDraftCount,
  };
}
