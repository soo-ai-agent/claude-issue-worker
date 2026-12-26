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

// ponytail: 끝난 이슈는 최근 몇 개만. 전부는 이슈 목록에서 본다
const RECENT_DONE_COUNT: number = 3;

export type HomeBoardView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    // 맨 위 한 문장 판정
    readonly headline: HomeHeadline;
    // 쉬는 중일 때 마지막 Claude 실행의 값들. 없으면 null
    readonly lastRun: readonly string[] | null;
    // 자동화가 켜졌는지. 아직 모르면 null
    readonly isAutomationOn: boolean | null;
    // 사람이 할 일
    readonly todos: readonly PersonTodoItem[];
    readonly stageCounts: readonly StageCount[];
    // 지금 처리 중인 이슈
    readonly active: readonly IssueCard[];
    // 다음 차례. 보드는 열린 이슈를 만든 순서로 읽는다. 엔진도 이 순서로 하나씩 맡는다
    readonly queue: readonly IssueCard[];
    // 최근 끝난 일
    readonly done: readonly IssueCard[];
  };

function cardsOfStages(cards: readonly IssueCard[], stages: readonly Stage[]): IssueCard[] {
  return cards.filter((card: IssueCard): boolean => stages.includes(card.state.stage));
}

/** 홈 화면이 그릴 값입니다. */
export function useHomeBoard(): HomeBoardView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  // 자동화 상태는 보조 조회다. 못 읽으면 「상태 보기」로 그린다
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
