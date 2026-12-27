// 표의 「대상」 칸. 이름을 누르면 그 대상의 로그만 거르고, ↗ 를 누르면 대상을 연다
import { Link, useSearchParams } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { IssueLink } from "@/features/logs/components/issue-link";
import styles from "@/features/logs/components/logs.module.css";
import { getTargetHref, getTargetKey, getTargetLabel } from "@/features/logs/utils/log-target";
import { makeNextSearch } from "@/features/logs/utils/next-search";
import listStyles from "./log-list.module.css";
import type { LogListItem, LogRowTarget } from "@/features/logs/types";

const MAX_PERIODIC_ISSUES = 4;

export function LogTargetCell({ item }: { item: LogListItem }) {
  const [searchParams] = useSearchParams();
  const { row, issueTitle } = item;
  if (row.target === null) {
    return <NoTargetText item={item} />;
  }

  if (row.issue === null) {
    const label = getTargetLabel(row.target);
    return (
      <span className={listStyles.target}>
        <Link
          to={makeNextSearch(searchParams, "target", getTargetKey(row.target))}
          aria-label={`${label} 로그만 보기`}
        >
          {label}
        </Link>
        <OpenTargetLink target={row.target} />
      </span>
    );
  }

  // PR 로 돈 실행도 그 PR 이 시작된 이슈로 묶어 보인다
  const issue: LogRowTarget = { kind: "issue", number: row.issue };
  const issueLabel = getTargetLabel(issue);
  const issueName = issueTitle === undefined ? issueLabel : `${issueLabel} ${issueTitle}`;
  return (
    <span className={listStyles.target}>
      <IssueLink
        number={row.issue}
        title={issueTitle}
        to={makeNextSearch(searchParams, "target", getTargetKey(issue))}
        oneLine
        label={`${issueName} 로그만 보기`}
      />
      <OpenTargetLink target={issue} />
      {row.target.kind === "pr" && (
        <a
          className={listStyles.pull}
          href={getTargetHref(row.target).to}
          aria-label={`${getTargetLabel(row.target)} GitHub 에서 열기`}
        >
          PR <span className="data-muted">#{row.target.number}</span>
        </a>
      )}
    </span>
  );
}

function NoTargetText({ item }: { item: LogListItem }) {
  if (item.row.isPeriodic) {
    return <PeriodicIssues numbers={item.periodicIssues} />;
  }
  if (item.row.run === null) {
    return <NoValue />;
  }
  const title = item.row.run.display_title;
  return (
    <span className={`data-muted ${styles.resultCell}`} title={title}>
      {title}
    </span>
  );
}

function PeriodicIssues({ numbers }: { numbers: number[] }) {
  if (numbers.length === 0) {
    return null;
  }
  const shownNumbers = numbers.slice(0, MAX_PERIODIC_ISSUES);
  const restCount = numbers.length - shownNumbers.length;
  return (
    <span className={listStyles.ink}>
      이슈 <span className="data">{shownNumbers.map((number) => `#${number}`).join(", ")}</span>
      {restCount > 0 && (
        <>
          {" "}
          외 <span className="data">{restCount}</span>개
        </>
      )}
    </span>
  );
}

function OpenTargetLink({ target }: { target: LogRowTarget }) {
  const label = `${getTargetLabel(target)} 열기`;
  const href = getTargetHref(target);
  if (href.inApp) {
    return (
      <Link className={listStyles.open} to={href.to} aria-label={label} title={label}>
        ↗
      </Link>
    );
  }
  return (
    <a className={listStyles.open} href={href.to} aria-label={label} title={label}>
      ↗
    </a>
  );
}
