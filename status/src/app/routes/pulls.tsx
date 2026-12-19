import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ISSUES_PATH, issuePath } from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { Board } from "@/types/dashboard";
import type { Label, PullRequest } from "@/types/github";
import styles from "@styles/components/ui/data-table.module.css";
import listStyles from "@styles/app/routes/issues/list.module.css";
import own from "@styles/app/routes/pulls.module.css";

const WORK_BRANCH_PREFIX: string = "claude/issue-";

/** 일꾼 브랜치(claude/issue-N)에서 이슈 번호를 꺼냅니다. 모양이 다르면 null. */
function issueNumberOfBranch(branch: string): number | null {
  const issueNumber: number = Number(branch.slice(WORK_BRANCH_PREFIX.length));
  return Number.isInteger(issueNumber) && issueNumber > 0 ? issueNumber : null;
}

function PullRequestRow({ pullRequest }: { pullRequest: PullRequest }): JSX.Element {
  const labels: readonly Label[] = pullRequest.labels;
  const issueNumber: number | null = issueNumberOfBranch(pullRequest.head.ref);
  return (
    <tr className={listStyles.row}>
      <td className={listStyles.number}>#{pullRequest.number}</td>
      <td className={styles.wrap}>
        <a className={listStyles.title} href={pullRequest.html_url} target="_blank" rel="noopener noreferrer">{pullRequest.title}</a>
      </td>
      <td>
        {issueNumber === null
          ? <span aria-label="이슈 없음">—</span>
          : <Link to={issuePath(issueNumber, "overview")}>이슈 #{issueNumber}</Link>}
      </td>
      <td className={listStyles.code}>{pullRequest.head.ref} → {pullRequest.base.ref}</td>
      <td className={styles.wrap}>
        {labels.length === 0
          ? <span aria-label="라벨 없음">—</span>
          : (
            <ul className={own.labels}>
              {labels.map((label: Label) => <li key={label.name}>{label.name}</li>)}
            </ul>
          )}
      </td>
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

  const pullRequests: readonly PullRequest[] = boardQuery.data.pullRequests.filter((pullRequest: PullRequest) =>
    pullRequest.head.ref.startsWith(WORK_BRANCH_PREFIX));
  return (
    <section>
      <PageHeader
        title="PR"
        description="일꾼이 이슈를 고치고 연 PR 가운데 아직 열려 있는 것이에요. 제목을 누르면 GitHub 에서, 이슈를 누르면 이 대시보드에서 자세히 볼 수 있어요."
      >
        {null}
      </PageHeader>
      <RefetchFailure isRefetchError={boardQuery.isRefetchError} />
      <div className={styles.scroll}>
        <table className={styles.table} aria-label="열린 PR">
          <thead>
            <tr>
              <th scope="col">번호</th>
              <th scope="col">제목</th>
              <th scope="col">이슈</th>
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
        {pullRequests.length === 0
          ? (
            <div className={`${styles.empty} ${listStyles.empty}`}>
              <p>지금 열려 있는 PR 이 없어요.</p>
              <p>머지된 PR 은 <Link to={ISSUES_PATH}>이슈</Link>를 열고 PR 탭에서 볼 수 있어요.</p>
            </div>
          )
          : null}
      </div>
    </section>
  );
}
