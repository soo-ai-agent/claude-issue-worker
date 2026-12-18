import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { Board } from "@/types/dashboard";
import type { Label, PullRequest } from "@/types/github";
import styles from "@styles/components/ui/data-table.module.css";

function PullRequestRow({ pullRequest }: { pullRequest: PullRequest }): JSX.Element {
  const labelNames: string[] = pullRequest.labels.map((label: Label) => label.name);
  return (
    <tr>
      <td>#{pullRequest.number}</td>
      <td className={styles.wrap}><a href={pullRequest.html_url}>{pullRequest.title}</a></td>
      <td>{pullRequest.head.ref} → {pullRequest.base.ref}</td>
      <td>{labelNames.join(", ")}</td>
    </tr>
  );
}

export function PullRequestListRoute(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  if (boardQuery.isPending) {
    return <QueryLoading />;
  }
  if (boardQuery.isLoadingError) {
    return <QueryErrorNotice error={boardQuery.error} />;
  }

  const pullRequests: readonly PullRequest[] = boardQuery.data.pullRequests;
  return (
    <section>
      <PageHeader title="PR" description="일꾼이 연 PR 목록이에요. 각 PR 이 어느 단계에 있는지 볼 수 있어요.">{null}</PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">번호</th>
              <th scope="col">제목</th>
              <th scope="col">브랜치</th>
              <th scope="col">라벨</th>
            </tr>
          </thead>
          <tbody>
            {pullRequests.map((pullRequest: PullRequest) => (
              <PullRequestRow key={pullRequest.number} pullRequest={pullRequest} />
            ))}
          </tbody>
        </table>
        {pullRequests.length === 0 ? <p className={styles.empty}>열려 있는 PR 이 없어요.</p> : null}
      </div>
    </section>
  );
}
