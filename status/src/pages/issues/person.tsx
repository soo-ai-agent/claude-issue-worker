// 「사람 확인 필요」 화면. 멈춰서 사람을 기다리는 이슈마다 무슨 일인지와 할 일을 보여 준다
import { useQuery } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import styles from "@/features/dashboard/components/person-issue-list.module.css";
import { PersonTodoListItem } from "@/features/dashboard/components/person-todo-list-item";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { getCardsNeedingPerson, makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

export function PersonRoute() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const cards = getCardsNeedingPerson(makeIssueCards(boardQuery.data));
  const todos = makePersonTodoItems(cards, personGuides);
  return (
    <section>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {cards.length === 0 ? (
        <EmptyState title="지금은 사람이 확인할 이슈가 없어요." />
      ) : (
        <ul className={styles.list} aria-label="사람 확인이 필요한 이슈">
          {todos.map((item) => (
            <li key={item.card.issue.number} className={styles.item}>
              <PersonTodoListItem item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
