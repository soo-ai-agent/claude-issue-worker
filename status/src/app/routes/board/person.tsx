import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { issuePath } from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { PersonItem } from "@/features/dashboard/types/stage";
import { createCards, personItems } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";

export function PersonRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const items: PersonItem[] = personItems(createCards(boardQuery.data));
  return (
    <section>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <h2>사람 확인 필요</h2>
      {items.length === 0 ? <p>사람이 확인할 이슈가 없어요.</p> : null}
      <ul>
        {items.map((item: PersonItem) => (
          <li key={item.issue.number}>
            <Link to={issuePath(item.issue.number, "overview")}>#{item.issue.number} {item.issue.title}</Link>
            {" - "}{item.reason}
          </li>
        ))}
      </ul>
    </section>
  );
}
