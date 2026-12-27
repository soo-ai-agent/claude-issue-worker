import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { findIssueNumber } from "@/config/dashboard";
import { getIssuePath } from "@/config/paths";
import type { PullRequest } from "@/types/github/pull-request";
import tableStyles from "@/components/ui/data-table.module.css";

export function LoosePullRequestRow({ pullRequest }: { pullRequest: PullRequest }) {
  const issueNumber = findIssueNumber(pullRequest.head.ref);
  return (
    <tr>
      <td className={tableStyles.number}>#{pullRequest.number}</td>
      <td className={tableStyles.wrap}>
        <a
          className={tableStyles.title}
          href={pullRequest.html_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {pullRequest.title}
        </a>
      </td>
      <td>
        {issueNumber === null ? (
          <NoValue />
        ) : (
          <Link to={getIssuePath(issueNumber, "overview")}>이슈 #{issueNumber}</Link>
        )}
      </td>
      <td className={tableStyles.code}>
        {pullRequest.head.ref} → {pullRequest.base.ref}
      </td>
    </tr>
  );
}
