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
import tableStyles from "@styles/components/ui/data-table.module.css";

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
      <div className={tableStyles.scroll}>
        {items.length === 0
          ? <p className={tableStyles.empty}>사람이 확인할 이슈가 없어요. 자동화가 멈추면 여기에 모여요.</p>
          : (
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th scope="col">번호</th>
                  <th scope="col">제목</th>
                  <th scope="col">왜 멈췄나요</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: PersonItem) => (
                  <tr key={item.issue.number}>
                    <td>#{item.issue.number}</td>
                    <td className={tableStyles.wrap}>
                      <Link to={issuePath(item.issue.number, "overview")}>{item.issue.title}</Link>
                    </td>
                    <td className={tableStyles.wrap}>{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
    </section>
  );
}
