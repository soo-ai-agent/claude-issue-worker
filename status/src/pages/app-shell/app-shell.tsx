import type { JSX } from "react";
import type { Board } from "@/types/board";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { AppLayout } from "@/components/layouts/app-layout";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function AppShell(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();

  let todoCount: number = 0;
  if (boardQuery.data !== undefined) {
    const cards: IssueCard[] = makeIssueCards(boardQuery.data);
    todoCount = makePersonTodoItems(cards, personGuides).length;
  }

  return <AppLayout todoCount={todoCount} />;
}
