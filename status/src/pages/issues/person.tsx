import type { JSX } from "react";
import type { Board } from "@/types/shared";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import styles from "@/features/dashboard/components/person-issue-list.module.css";
import { PersonTodoListItem } from "@/features/dashboard/components/person-todo-list-item";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makePersonTodoItems, type PersonTodoItem } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function PersonRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const todos: PersonTodoItem[] = makePersonTodoItems(makeIssueCards(boardQuery.data), personGuides);
  return (
    <section>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {todos.length === 0 ? (
        <EmptyState title="지금은 내가 할 일이 없어요." description="멈춰서 사람을 기다리는 이슈와 병합만 남은 이슈가 여기에 모여요." />
      ) : (
        <ul className={styles.list} aria-label="내가 할 일">
          {todos.map(
            (item: PersonTodoItem): JSX.Element => (
              <li key={item.card.issue.number} className={styles.item}>
                <PersonTodoListItem item={item} />
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
