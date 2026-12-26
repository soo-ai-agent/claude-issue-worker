import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonTodoListItem } from "@/features/dashboard/components/person-todo-list-item";
import { type PersonIssueListView, usePersonIssueList } from "@/features/dashboard/hooks/use-person-issue-list";
import type { PersonTodoItem } from "@/features/dashboard/types/person-todo-item";
import styles from "./person-issue-list.module.css";

/** 사람 확인이 필요한 이슈를 모아 보여 줍니다. 이슈마다 무슨 일 / 왜 / 할 일이 있어요. */
export function PersonIssueList(): JSX.Element {
  const view: PersonIssueListView = usePersonIssueList();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <section>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      {view.isEmpty
        ? <EmptyState title="지금은 사람이 확인할 이슈가 없어요." />
        : (
          <ul className={styles.list} aria-label="사람 확인이 필요한 이슈">
            {view.todos.map((item: PersonTodoItem): JSX.Element => <li key={item.card.issue.number} className={styles.item}><PersonTodoListItem item={item} /></li>)}
          </ul>
        )}
    </section>
  );
}
