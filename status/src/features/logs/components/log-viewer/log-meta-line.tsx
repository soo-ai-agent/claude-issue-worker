import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Fragment, type ReactNode, type JSX } from "react";
import { Link } from "react-router";

import { getIssueLogsPath, getIssuePath } from "@/config/paths";
import { IssueLink } from "@/features/logs/components/issue-link";
import { RunBadge } from "@/features/logs/components/run-badge";
import styles from "@/features/logs/components/logs.module.css";
import { findBaseIssue, makeIssueFinder } from "@/features/logs/utils/base-issue";
import { getTargetHref, getTargetLabel, parseRunTarget, type TargetHref } from "@/features/logs/utils/log-target";
import { makeSizeText, makeSpentTimeText, parseHeader, parseTarget } from "@/features/logs/utils/logs";
import { makeRunMap } from "@/features/logs/utils/rows";
import { getLogFilePath, logRunsOptions } from "@/lib/github/logs";
import { getClockText, getFullTimeText } from "@/utils/time";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogTarget } from "@/features/logs/types/log-target";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Board } from "@/types/board";
import type { LogFile } from "@/types/log-file";
import baseStyles from "@/components/ui/base.module.css";
import { useGetBoard } from "@/hooks/use-get-board";
import { useGetLogText } from "@/hooks/use-get-log-text";

export function LogMetaLine({ file }: { file: LogFile }): JSX.Element {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(getLogFilePath(file, "log"));
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useQuery({ ...logRunsOptions(), select: makeRunMap });
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();

  const header: LogHeader | null = textQuery.data === undefined ? null : parseHeader(textQuery.data);
  const target: LogRowTarget | null = findTarget(header, runsQuery.data?.get(file.runId));
  const findIssueOfPull: IssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issueNumber: number | null = findBaseIssue(header, target, findIssueOfPull);

  const parts: { key: string; node: ReactNode }[] = [];
  if (issueNumber !== null) {
    const issue: Issue | undefined = boardQuery.data?.issues.find((found: Issue): boolean => found.number === issueNumber);
    const path: string = getIssuePath(issueNumber, "overview");
    parts.push({
      key: "issue",
      node: <IssueLink number={issueNumber} title={issue?.title} to={path} />,
    });
    parts.push({
      key: "issueLogs",
      node: <Link to={getIssueLogsPath(issueNumber)}>이 이슈의 다른 로그</Link>,
    });
  }
  if (target !== null && target.kind !== "issue") {
    parts.push({ key: "target", node: <TargetLink target={target} /> });
  }
  if (header !== null && header.status !== "") {
    parts.push({
      key: "status",
      node: <RunBadge run={{ status: "completed", conclusion: header.status }} />,
    });
  }
  if (header !== null && header.started !== "") {
    parts.push({ key: "time", node: <RunTime header={header} /> });
  }
  if (file.attempt > 1) {
    parts.push({
      key: "attempt",
      node: (
        <span>
          <span className={baseStyles.data}>{file.attempt}</span>번째 시도
        </span>
      ),
    });
  }
  parts.push({ key: "size", node: <span className={baseStyles.data}>{makeSizeText(file.logBytes)}</span> });

  return (
    <p className={styles.meta}>
      {parts.map(
        (part, index: number): JSX.Element => (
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

function findTarget(header: LogHeader | null, run: WorkflowRun | undefined): LogRowTarget | null {
  const headerTarget: LogTarget | null = header === null ? null : parseTarget(header.target);
  if (headerTarget !== null) {
    return headerTarget;
  }
  return run === undefined ? null : parseRunTarget(run.display_title);
}

function TargetLink({ target }: { target: LogRowTarget }): JSX.Element {
  const href: TargetHref = getTargetHref(target);
  const label: string = getTargetLabel(target);
  return href.isInApp ? <Link to={href.to}>{label}</Link> : <a href={href.to}>{label}</a>;
}

function RunTime({ header }: { header: LogHeader }): JSX.Element {
  const { started, finished }: LogHeader = header;
  let finishedText: string = "";
  if (finished !== "") {
    finishedText = ` → ${getClockText(finished)} (${makeSpentTimeText(Date.parse(started), Date.parse(finished))})`;
  }
  return (
    <span className={baseStyles.data} title={getFullTimeText(started)}>
      {getClockText(started)}
      {finishedText}
    </span>
  );
}
