import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { EmptyState } from "@/components/ui/empty-state";
import { issuePath } from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { PersonItem } from "@/features/dashboard/types/stage";
import { createCards, personItems } from "@/features/dashboard/utils/stage";
import type { Board } from "@/types/dashboard";
import tableStyles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/issues/person.module.css";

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
      <p className={`caption ${own.guide}`}>
        재작업이 정해 둔 횟수를 넘거나 실행이 실패하면 자동화가 멈추고 여기에 모여요. 이슈를 열어 이유를 보고 댓글로 방향을 알려 주세요.
      </p>
      {items.length === 0
        ? (
          <EmptyState
            title="지금은 사람이 확인할 이슈가 없어요."
            description="멈춘 이슈가 생기면 이 탭 이름 옆에 개수가 보여요."
          />
        )
        : (
          <div className={tableStyles.scroll}>
            <table className={tableStyles.table} aria-label="사람 확인이 필요한 이슈">
              <thead>
                <tr>
                  <th scope="col">번호</th>
                  <th scope="col">제목</th>
                  <th scope="col">왜 멈췄나요</th>
                  <th scope="col"><span className="sr-only">동작</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: PersonItem) => (
                  <tr key={item.issue.number}>
                    <td className={tableStyles.number}>#{item.issue.number}</td>
                    <td className={tableStyles.wrap}>
                      <Link className={tableStyles.title} to={issuePath(item.issue.number, "overview")}>{item.issue.title}</Link>
                    </td>
                    <td className={`${tableStyles.wrap} ${own.reason}`}>{item.reason}</td>
                    <td>
                      <div className={tableStyles.actions}>
                        <Link to={issuePath(item.issue.number, "overview")}>확인하기</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </section>
  );
}
