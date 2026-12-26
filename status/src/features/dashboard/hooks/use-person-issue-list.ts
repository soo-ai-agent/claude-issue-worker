import type { UseQueryResult } from "@tanstack/react-query";

import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards, getCardsNeedingPerson } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/board";

export type PersonIssueListView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly isRefetchError: boolean;
    readonly isEmpty: boolean;
    readonly todos: readonly PersonTodoItem[];
  };

export function usePersonIssueList(): PersonIssueListView {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: ReadonlyMap<number, PersonGuideWithReason> = usePersonGuides();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards: IssueCard[] = getCardsNeedingPerson(makeIssueCards(boardQuery.data));
  return { status: "success", isRefetchError: boardQuery.isRefetchError, isEmpty: cards.length === 0, todos: makePersonTodoItems(cards, personGuides) };
}
