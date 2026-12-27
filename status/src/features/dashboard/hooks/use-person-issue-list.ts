import { boardOptions } from "@/lib/github/board";
import { useQuery } from "@tanstack/react-query";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards, getCardsNeedingPerson } from "@/features/dashboard/utils/stage";
import type { PersonTodoItem } from "@/features/dashboard/types";

export type PersonIssueListView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      isRefetchError: boolean;
      isEmpty: boolean;
      todos: PersonTodoItem[];
    };

export function usePersonIssueList(): PersonIssueListView {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  if (boardQuery.isPending) {
    return { status: "pending" };
  }
  if (boardQuery.isLoadingError) {
    return { status: "error", error: boardQuery.error };
  }
  const cards = getCardsNeedingPerson(makeIssueCards(boardQuery.data));
  return {
    status: "success",
    isRefetchError: boardQuery.isRefetchError,
    isEmpty: cards.length === 0,
    todos: makePersonTodoItems(cards, personGuides),
  };
}
