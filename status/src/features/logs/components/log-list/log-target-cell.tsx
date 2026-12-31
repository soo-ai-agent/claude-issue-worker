import type { JSX } from "react";
import { Link, useSearchParams } from "react-router";

import { NoValue } from "@/components/ui/no-value";
import { IssueLink } from "@/features/logs/components/issue-link";
import styles from "@/features/logs/components/logs.module.css";
import { getPullUrl, getTargetHref, getTargetKey, getTargetLabel, type TargetHref } from "@/features/logs/utils/log-target";
import { makeNextSearch } from "@/features/logs/utils/next-search";
import listStyles from "./log-list.module.css";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import baseStyles from "@/components/ui/base.module.css";

const MAX_PERIODIC_ISSUES: number = 4;

export function LogTargetCell({ item }: { item: LogListItem }): JSX.Element {
  const [searchParams] = useSearchParams();
  const { row, issueTitle }: LogListItem = item;
  if (row.target === null) {
    return <NoTargetText item={item} />;
  }

  if (row.issue === null) {
    const label: string = getTargetLabel(row.target);
    return (
      <span className={listStyles.target}>
        <Link to={makeNextSearch(searchParams, "target", getTargetKey(row.target))} aria-label={`${label} 로그만 보기`}>
          {label}
        </Link>
        <OpenTargetLink target={row.target} />
      </span>
    );
  }

  const issue: LogRowTarget = { kind: "issue", number: row.issue };
  const issueLabel: string = getTargetLabel(issue);
  const issueName: string = issueTitle === undefined ? issueLabel : `${issueLabel} ${issueTitle}`;
  return (
    <span className={listStyles.target}>
      <IssueLink number={row.issue} title={issueTitle} to={makeNextSearch(searchParams, "target", getTargetKey(issue))} isOneLine label={`${issueName} 로그만 보기`} />
      <OpenTargetLink target={issue} />
      {row.target.kind === "pr" ? (
        <a className={listStyles.pull} href={getPullUrl(row.target.number)} aria-label={`${getTargetLabel(row.target)} GitHub 에서 열기`}>
          PR <span className={baseStyles.dataMuted}>#{row.target.number}</span>
        </a>
      ) : (
        <></>
      )}
    </span>
  );
}

function NoTargetText({ item }: { item: LogListItem }): JSX.Element {
  if (item.row.isPeriodic) {
    return <PeriodicIssues numbers={item.periodicIssues} />;
  }
  if (item.row.run === null) {
    return <NoValue />;
  }
  const title: string = item.row.run.display_title;
  return (
    <span className={`${baseStyles.dataMuted} ${styles.resultCell}`} title={title}>
      {title}
    </span>
  );
}

function PeriodicIssues({ numbers }: { numbers: number[] }): JSX.Element {
  if (numbers.length === 0) {
    return <></>;
  }
  const shownNumbers: number[] = numbers.slice(0, MAX_PERIODIC_ISSUES);
  const restCount: number = numbers.length - shownNumbers.length;
  return (
    <span className={listStyles.ink}>
      이슈 <span className={baseStyles.data}>{shownNumbers.map((number: number): string => `#${number}`).join(", ")}</span>
      {restCount > 0 ? (
        <>
          {" "}
          외 <span className={baseStyles.data}>{restCount}</span>개
        </>
      ) : (
        <></>
      )}
    </span>
  );
}

function OpenTargetLink({ target }: { target: LogRowTarget }): JSX.Element {
  const label: string = `${getTargetLabel(target)} 열기`;
  const href: TargetHref = getTargetHref(target);
  if (href.isInApp) {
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
