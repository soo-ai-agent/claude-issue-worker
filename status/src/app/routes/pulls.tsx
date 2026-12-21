import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_PATH, issuePath } from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import type { IssueCard } from "@/features/dashboard/types/stage";
import { STAGE_TEXT, createCards } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import type { Board } from "@/types/dashboard";
import type { PullRequest } from "@/types/github";
import styles from "@styles/components/ui/data-table.module.css";

const WORK_BRANCH_PREFIX: string = "claude/issue-";

/** 일꾼 브랜치(claude/issue-N)에서 이슈 번호를 꺼냅니다. 모양이 다르면 null. */
function issueNumberOfBranch(branch: string): number | null {
  const issueNumber: number = Number(branch.slice(WORK_BRANCH_PREFIX.length));
  return Number.isInteger(issueNumber) && issueNumber > 0 ? issueNumber : null;
}

function PullRequestRow({ pullRequest, cards }: { pullRequest: PullRequest; cards: readonly IssueCard[] }): JSX.Element {
  const issueNumber: number | null = issueNumberOfBranch(pullRequest.head.ref);
  const card: IssueCard | undefined = cards.find((candidate: IssueCard) => candidate.issue.number === issueNumber);
  return (
    <tr>
      <td className={styles.number}>#{pullRequest.number}</td>
      <td className={styles.wrap}>
        <a className={styles.title} href={pullRequest.html_url} target="_blank" rel="noopener noreferrer">{pullRequest.title}</a>
      </td>
      <td>
        {issueNumber === null
          ? <NoValue />
          : <Link to={issuePath(issueNumber, "overview")}>이슈 #{issueNumber}</Link>}
      </td>
      <td className={styles.code}>{pullRequest.head.ref} → {pullRequest.base.ref}</td>
      <td>
        {card === undefined
          ? <NoValue />
          : <StatusBadge tone={toneOfStage(card.state)} label={STAGE_TEXT[card.state.stage]} />}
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

  const cards: readonly IssueCard[] = createCards(boardQuery.data);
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
              <th scope="col">상태</th>
            </tr>
          </thead>
          <tbody>
            {pullRequests.map((pullRequest: PullRequest) => (
              <PullRequestRow key={pullRequest.number} pullRequest={pullRequest} cards={cards} />
            ))}
          </tbody>
        </table>
        {pullRequests.length === 0
          ? (
            <div className={styles.empty}>
              <p>지금 열려 있는 PR 이 없어요.</p>
              <p>병합된 PR 은 <Link to={ISSUES_PATH}>이슈</Link>를 열고 PR 탭에서 볼 수 있어요.</p>
            </div>
          )
          : null}
      </div>
    </section>
  );
}
