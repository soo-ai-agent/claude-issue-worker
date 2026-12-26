import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";
import { personTodoItems } from "@/features/dashboard/utils/person-guides";
import { createCards, personItems } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

export type PersonIssueListView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    // 사람이 확인할 이슈가 없다
    readonly isEmpty: boolean;
    readonly todos: readonly PersonTodoItem[];
  };

/** 사람 확인이 필요한 이슈 목록이 그릴 값입니다. */
export function usePersonIssueList(): PersonIssueListView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = usePersonGuides();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards: IssueCard[] = personItems(createCards(boardQuery.data));
  return { status: "success", isRefetchError: boardQuery.isRefetchError, isEmpty: cards.length === 0, todos: personTodoItems(cards, persons) };
}
