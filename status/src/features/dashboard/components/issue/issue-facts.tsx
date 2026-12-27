import { DueDate } from "@/components/ui/due-date";
import { NoValue } from "@/components/ui/no-value";
import styles from "@/features/dashboard/components/issue/issue-frame.module.css";
import type { IssueDetail } from "@/types/issue-detail";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function IssueFacts({
  detail,
  isPullRequestTab,
}: {
  detail: IssueDetail;
  isPullRequestTab: boolean;
}) {
  const { issue, pullRequest, commits } = detail;
  return (
    <aside className={styles.side}>
      <dl className={styles.facts}>
        {isPullRequestTab && pullRequest !== null ? null : (
          <>
            <dt>PR</dt>
            <dd>
              {pullRequest === null ? (
                <NoValue />
              ) : (
                <a href={pullRequest.html_url} title={pullRequest.title}>
                  #{pullRequest.number}
                </a>
              )}
            </dd>
          </>
        )}
        <dt>마감</dt>
        <dd>
          <DueDate milestone={issue.milestone} isOpen={issue.state === "open"} />
        </dd>
        <dt>라벨</dt>
        <dd>
          {issue.labels.length === 0 ? (
            <NoValue />
          ) : (
            issue.labels.map((label) => (
              <span key={label.name} className={styles.label}>
                {label.name}
              </span>
            ))
          )}
        </dd>
        <dt>커밋</dt>
        <dd>{commits.length}개</dd>
        <dt>만든 때</dt>
        <dd>
          <time dateTime={issue.created_at} title={getFullTimeText(issue.created_at)}>
            {getShortTimeText(issue.created_at)}
          </time>
        </dd>
        <dt>바뀐 때</dt>
        <dd>
          <time dateTime={issue.updated_at} title={getFullTimeText(issue.updated_at)}>
            {getShortTimeText(issue.updated_at)}
          </time>
        </dd>
      </dl>
    </aside>
  );
}
