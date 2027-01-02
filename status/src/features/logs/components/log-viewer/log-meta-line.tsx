import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Fragment, type ReactNode, type JSX } from "react";
import { Link } from "react-router";

import { IssueLink } from "@/features/logs/components/issue-link";
import { RunBadge } from "@/features/logs/components/run-badge";
import styles from "@/features/logs/components/logs.module.css";
import { findBaseIssue, makeIssueFinder } from "@/features/logs/utils/base-issue";
import { getTargetHref, getTargetLabel, type TargetHref } from "@/features/logs/utils/log-target";
import { makeSizeText, makeSpentTimeText, parseHeader } from "@/features/logs/utils/logs";
import { findRowTarget, makeRunMap } from "@/features/logs/utils/rows";
import { boardOptions } from "@/lib/github/board";
import { getLogFilePath, logRunsOptions, logTextOptions } from "@/lib/github/logs";
import { getClockText, getFullTimeText } from "@/utils/time";
import type { LogHeader, LogRowTarget, IssueOfPull } from "@/features/logs/types";
import type { WorkflowRun, Issue } from "@/types/github";
import type { LogFile, Board } from "@/types/shared";

interface MetaPart {
  key: string;
  node: ReactNode;
}

export function LogMetaLine({ file }: { file: LogFile }): JSX.Element {
  const headerQuery: UseQueryResult<LogHeader, Error> = useQuery({ ...logTextOptions(getLogFilePath(file, "log")), select: parseHeader });
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useQuery({ ...logRunsOptions(), select: makeRunMap });
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());

  const headers: LogHeader[] = headerQuery.data === undefined ? [] : [headerQuery.data];
  const target: LogRowTarget | null = findRowTarget(headers, runsQuery.data?.get(file.runId) ?? null);
  const findIssueOfPull: IssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issueNumber: number | null = findBaseIssue(target, headerQuery.data?.issue ?? null, findIssueOfPull);

  const parts: MetaPart[] = [];
  if (issueNumber !== null) {
    const issues: Issue[] = boardQuery.data?.issues ?? [];
    const title: string = issues.find((issue: Issue): boolean => issue.number === issueNumber)?.title ?? "";
    parts.push({ key: "issue", node: <IssueLink number={issueNumber} title={title} to={`/issues/${issueNumber}/overview`} isOneLine={false} /> });
    parts.push({
      key: "issueLogs",
      node: <Link to={`/logs?target=issue%23${issueNumber}`}>이 이슈의 다른 로그</Link>,
    });
  }
  if (target !== null && target.kind !== "issue") {
    parts.push({ key: "target", node: <TargetLink target={target} /> });
  }
  if (headerQuery.data !== undefined) {
    const header: LogHeader = headerQuery.data;
    parts.push({ key: "status", node: <RunBadge run={{ status: "completed", conclusion: header.status }} /> });
    parts.push({ key: "time", node: <RunTime header={header} /> });
  }
  if (file.attempt > 1) {
    parts.push({
      key: "attempt",
      node: (
        <span>
          <span className="data">{file.attempt}</span>번째 시도
        </span>
      ),
    });
  }
  parts.push({ key: "size", node: <span className="data">{makeSizeText(file.logBytes)}</span> });

  return (
    <p className={styles.meta}>
      {parts.map(
        (part: MetaPart, index: number): JSX.Element => (
          <Fragment key={part.key}>
            {index > 0 ? (
              <span className={styles.dot} aria-hidden="true">
                ·
              </span>
            ) : (
              <></>
            )}
            {part.node}
          </Fragment>
        ),
      )}
    </p>
  );
}

function TargetLink({ target }: { target: LogRowTarget }): JSX.Element {
  const href: TargetHref = getTargetHref(target);
  const label: string = getTargetLabel(target);
  return href.isInApp ? <Link to={href.to}>{label}</Link> : <a href={href.to}>{label}</a>;
}

function RunTime({ header }: { header: LogHeader }): JSX.Element {
  const { started, finished }: LogHeader = header;
  const spentTime: string = makeSpentTimeText(Date.parse(started), Date.parse(finished));
  return (
    <span className="data" title={getFullTimeText(started)}>
      {getClockText(started)} → {getClockText(finished)} ({spentTime})
    </span>
  );
}
