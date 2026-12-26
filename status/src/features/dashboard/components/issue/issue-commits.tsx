import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { issuePath } from "@/config/paths";
import { CommitPage } from "@/features/dashboard/components/commit-page";
import { CommitList } from "@/features/dashboard/components/issue/commit-list";
import { type IssueCommitsView, useIssueCommits } from "@/features/dashboard/hooks/use-issue-commits";

/** 이슈의 커밋 탭입니다. sha 는 주소에 적힌 커밋이고, 없으면 null 이에요. */
export function IssueCommits({ issueNumber, sha }: { readonly issueNumber: number; readonly sha: string | null }): JSX.Element {
  const view: IssueCommitsView = useIssueCommits(issueNumber, sha);
  if (view.status === "pending") {
    return <></>;
  }
  if (view.status === "empty") {
    return <EmptyState title="아직 커밋이 없어요." description="일꾼이 커밋을 올리면 여기에 보여요." />;
  }
  if (view.sha === null) {
    return (
      <CommitList issueNumber={issueNumber} currentSha={null}>
        <EmptyState
          title="이 이슈의 커밋이 아니에요."
          description="커밋을 다시 쓴 뒤라면 번호가 바뀌었을 수 있어요."
          action={<Link className="button" to={issuePath(issueNumber, "commits")}>커밋 목록으로</Link>}
        />
      </CommitList>
    );
  }
  return (
    <CommitList issueNumber={issueNumber} currentSha={view.sha}>
      <CommitPage issueNumber={issueNumber} sha={view.sha} />
    </CommitList>
  );
}
