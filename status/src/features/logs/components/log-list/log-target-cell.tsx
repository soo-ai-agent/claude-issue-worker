import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { IssueLink } from "@/features/logs/components/issue-link";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { getTargetLabel } from "@/features/logs/utils/log-target";
import { getTargetHref } from "@/features/logs/utils/target-href";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";
import { LogPeriodicIssues } from "./log-periodic-issues";
import { LogTargetOpenLink } from "./log-target-open-link";

export function LogTargetCell({ item }: { item: LogListItem }) {
  const target = item.row.target;
  if (target === null || item.filterSearch === null) {
    if (item.row.isPeriodic) {
      return <LogPeriodicIssues numbers={item.periodicIssues} />;
    }
    if (item.row.run === null) {
      return <NoValue />;
    }
    return (
      <span className={`data-muted ${own.resultCell}`} title={item.row.run.display_title}>
        {item.row.run.display_title}
      </span>
    );
  }
  if (item.row.issue !== null) {
    const issue: LogRowTarget = { kind: "issue", number: item.row.issue };
    const issueName =
      item.issueTitle === null
        ? getTargetLabel(issue)
        : `${getTargetLabel(issue)} ${item.issueTitle}`;
    return (
      <span className={list.target}>
        <IssueLink
          number={item.row.issue}
          title={item.issueTitle}
          to={item.filterSearch}
          oneLine
          label={`${issueName} 로그만 보기`}
        />
        <LogTargetOpenLink target={issue} />
        {target.kind === "pr" ? (
          <a
            className={list.pull}
            href={getTargetHref(target).to}
            aria-label={`${getTargetLabel(target)} GitHub 에서 열기`}
          >
            PR <span className="data-muted">#{target.number}</span>
          </a>
        ) : null}
      </span>
    );
  }
  return (
    <span className={list.target}>
      <Link to={item.filterSearch} aria-label={`${getTargetLabel(target)} 로그만 보기`}>
        {getTargetLabel(target)}
      </Link>
      <LogTargetOpenLink target={target} />
    </span>
  );
}
