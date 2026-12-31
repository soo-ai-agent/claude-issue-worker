import { useQuery } from "@tanstack/react-query";

import { AppLayout } from "@/components/layouts/app-layout";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function AppShell() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();

  let todoCount = 0;
  if (boardQuery.data !== undefined) {
    const cards = makeIssueCards(boardQuery.data);
    todoCount = makePersonTodoItems(cards, personGuides).length;
  }

  return <AppLayout todoCount={todoCount} />;
}
