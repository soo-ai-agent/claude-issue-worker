import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonIssueHead, PersonTodo } from "@/features/dashboard/components/person-todo";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { useGetPersonGuides } from "@/features/dashboard/hooks/use-get-person-guides";
import type { IssueCard } from "@/features/dashboard/types/stage";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";
import { createCards, personItems } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import own from "@styles/app/routes/issues/person.module.css";

export function PersonRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const persons: ReadonlyMap<number, PersonGuideOfDetail> = useGetPersonGuides();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const items: IssueCard[] = personItems(createCards(boardQuery.data));
  return (
    <section>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      {items.length === 0
        ? (
          <EmptyState title="지금은 사람이 확인할 이슈가 없어요." />
        )
        : (
          <ul className={own.list} aria-label="사람 확인이 필요한 이슈">
            {items.map((card: IssueCard) => {
              const person: PersonGuideOfDetail | undefined = persons.get(card.issue.number);
              return person === undefined ? null : (
                <li key={card.issue.number} className={own.item}>
                  <PersonTodo guide={person.guide} issueNumber={card.issue.number} reason={person.reason} head={<PersonIssueHead issue={card.issue} guide={person.guide} />} />
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
