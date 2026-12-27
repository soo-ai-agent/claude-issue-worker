// 이슈 목록의 어느 이슈와도 이어지지 않은 열린 PR 의 표
import { Link } from "react-router-dom";

import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { Section } from "@/components/ui/section";
import { findIssueNumber } from "@/config/dashboard";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue-list/issue-list.module.css";
import type { PullRequest } from "@/types/github";

export function LoosePullRequests({ pullRequests }: { pullRequests: PullRequest[] }) {
  return (
    <div className={styles.below}>
      <Section
        title="이슈 목록에 없는 열린 PR"
        description="이슈에서 claude 라벨이 빠졌거나 오래전에 닫힌 이슈의 PR 이에요."
        card={false}
      >
        <div className={tableStyles.scroll}>
          <table className={tableStyles.table} aria-label="이슈 목록에 없는 열린 PR">
            <thead>
              <tr>
                <th scope="col">번호</th>
                <th scope="col">제목</th>
                <th scope="col">이슈</th>
                <th scope="col">브랜치</th>
              </tr>
            </thead>
            <tbody>
              {pullRequests.map((pullRequest) => (
                <PullRequestRow key={pullRequest.number} pullRequest={pullRequest} />
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

function PullRequestRow({ pullRequest }: { pullRequest: PullRequest }) {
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
