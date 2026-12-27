import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonTodoListItem } from "@/features/dashboard/components/person-todo-list-item";
import { usePersonIssueList } from "@/features/dashboard/hooks/use-person-issue-list";
import styles from "./person-issue-list.module.css";

export function PersonIssueList() {
  const view = usePersonIssueList();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <section>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      {view.isEmpty ? (
        <EmptyState title="지금은 사람이 확인할 이슈가 없어요." />
      ) : (
        <ul className={styles.list} aria-label="사람 확인이 필요한 이슈">
          {view.todos.map((item) => (
            <li key={item.card.issue.number} className={styles.item}>
              <PersonTodoListItem item={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
