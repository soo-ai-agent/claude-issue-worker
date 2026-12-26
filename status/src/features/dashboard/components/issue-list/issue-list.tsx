import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NEW_ISSUE_PATH } from "@/config/paths";
import { IssueListRow } from "@/features/dashboard/components/issue-list/issue-list-row";
import { LoosePullRequests } from "@/features/dashboard/components/issue-list/loose-pull-requests";
import { type IssueListView, useIssueList } from "@/features/dashboard/hooks/use-issue-list";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import type { Issue } from "@/types/github/issue";
import tableStyles from "@/components/ui/data-table.module.css";

/** 맡긴 이슈를 모두 보여 줍니다. 줄마다 지금 단계와 할 일로 가는 길이 있고, 이슈를 닫을 수 있어요. */
export function IssueList(): JSX.Element {
  const view: IssueListView = useIssueList();
  // 닫기를 누른 이슈. 확인 창이 열려 있는 동안만 값이 있다. 목록을 다시 읽어 이 이슈가 빠져도 창의 글이 바뀌지 않게 이슈째로 둔다
  const [closingIssue, setClosingIssue] = useState<Issue | null>(null);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }

  function closeDialog(): void {
    setClosingIssue(null);
  }

  return (
    <>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      {view.closeError === null ? null : <QueryErrorNotice error={view.closeError} />}
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table} aria-label="이슈 목록">
          <thead>
            <tr>
              <th scope="col">번호</th>
              <th scope="col">제목</th>
              <th scope="col">단계</th>
              <th scope="col">지금 하는 일</th>
              <th scope="col">PR</th>
              <th scope="col">마감</th>
              <th scope="col">마지막 변경</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row: IssueRowView): JSX.Element => <IssueListRow key={row.card.issue.number} row={row} onClose={setClosingIssue} />)}
          </tbody>
        </table>
        {view.rows.length === 0
          ? (
            <div className={tableStyles.empty}>
              <p>아직 이슈가 없어요.</p>
              <p><Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link></p>
            </div>
          )
          : null}
      </div>
      {view.loosePullRequests.length === 0 ? null : <LoosePullRequests pullRequests={view.loosePullRequests} />}
      {closingIssue === null ? null : (
        <ConfirmDialog
          title="이슈를 닫을까요?"
          confirmLabel="이슈 닫기"
          isPending={view.isClosing}
          onClose={closeDialog}
          onConfirm={(): void => view.closeIssue(closingIssue.number, closeDialog)}
        >
          <p>#{closingIssue.number} {closingIssue.title}</p>
          <p>닫으면 자동화가 이 이슈에 새 작업을 시작하지 않고, 열린 PR 은 바로 닫고 브랜치를 지워요. 일꾼이 작업 중이면 끝난 뒤에 닫아요. GitHub 에서 다시 열 수 있어요.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
