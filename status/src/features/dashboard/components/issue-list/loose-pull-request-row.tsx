import type { JSX } from "react";
import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { issueNumberOfBranch } from "@/config/dashboard";
import { issuePath } from "@/config/paths";
import type { PullRequest } from "@/types/github/pull-request";
import tableStyles from "@/components/ui/data-table.module.css";

/** 이슈 목록에 없는 열린 PR 한 줄이에요. 제목은 GitHub 으로, 이슈는 이 대시보드의 이슈 화면으로 가요. */
export function LoosePullRequestRow({ pullRequest }: { readonly pullRequest: PullRequest }): JSX.Element {
  const issueNumber: number | null = issueNumberOfBranch(pullRequest.head.ref);
  return (
    <tr>
      <td className={tableStyles.number}>#{pullRequest.number}</td>
      <td className={tableStyles.wrap}>
        <a className={tableStyles.title} href={pullRequest.html_url} target="_blank" rel="noopener noreferrer">{pullRequest.title}</a>
      </td>
      <td>
        {issueNumber === null
          ? <NoValue />
          : <Link to={issuePath(issueNumber, "overview")}>이슈 #{issueNumber}</Link>}
      </td>
      <td className={tableStyles.code}>{pullRequest.head.ref} → {pullRequest.base.ref}</td>
    </tr>
  );
}
