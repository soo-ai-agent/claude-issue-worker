// 로그 제목 아래의 한 줄. 이슈, 대상, 상태, 시각, 시도 수, 크기를 가운뎃점으로 잇는다
import { useQuery } from "@tanstack/react-query";
import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath, LOGS_PATH } from "@/config/paths";
import { IssueLink } from "@/features/logs/components/issue-link";
import styles from "@/features/logs/components/logs.module.css";
import { findBaseIssue, makeIssueFinder } from "@/features/logs/utils/base-issue";
import {
  getTargetHref,
  getTargetKey,
  getTargetLabel,
  parseRunTarget,
} from "@/features/logs/utils/log-target";
import { makeSizeText, parseHeader, parseTarget } from "@/features/logs/utils/logs";
import { makeRunMap } from "@/features/logs/utils/rows";
import { boardOptions } from "@/lib/github/board";
import { getLogFilePath, logRunsOptions, logTextOptions } from "@/lib/github/logs";
import { getRunStatus } from "@/utils/run-status";
import { getClockText, getFullTimeText } from "@/utils/time";
import type { LogHeader, LogRowTarget } from "@/features/logs/types";
import type { WorkflowRun } from "@/types/github";
import type { LogFile } from "@/types/shared";

export function LogMetaLine({ file }: { file: LogFile }) {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "log")));
  const runsQuery = useQuery({ ...logRunsOptions(), select: makeRunMap });
  const boardQuery = useQuery(boardOptions());

  const header = textQuery.data === undefined ? null : parseHeader(textQuery.data);
  const target = findTarget(header, runsQuery.data?.get(file.runId));
  const findIssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issueNumber = findBaseIssue(header, target, findIssueOfPull);

  const parts: { key: string; node: ReactNode }[] = [];
  if (issueNumber !== null) {
    const issue = boardQuery.data?.issues.find((found) => found.number === issueNumber);
    const path = getIssuePath(issueNumber, "overview");
    parts.push({
      key: "issue",
      node: <IssueLink number={issueNumber} title={issue?.title} to={path} />,
    });
    // 로그 목록을 이 이슈로 거른 주소. 예: /logs?target=issue%2317
    const issueSearch = new URLSearchParams({
      target: getTargetKey({ kind: "issue", number: issueNumber }),
    });
    parts.push({
      key: "issueLogs",
      node: <Link to={`${LOGS_PATH}?${issueSearch.toString()}`}>이 이슈의 다른 로그</Link>,
    });
  }
  // 대상이 이슈면 위의 이슈와 같다
  if (target !== null && target.kind !== "issue") {
    parts.push({ key: "target", node: <TargetLink target={target} /> });
  }
  if (header !== null && header.status !== "") {
    const status = getRunStatus({ status: "completed", conclusion: header.status });
    parts.push({
      key: "status",
      node: <StatusBadge tone={status.tone} label={status.label} />,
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
          <span className="data">{file.attempt}</span>번째 시도
        </span>
      ),
    });
  }
  parts.push({ key: "size", node: <span className="data">{makeSizeText(file.logBytes)}</span> });

  return (
    <p className={styles.meta}>
      {parts.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 && (
            <span className={styles.dot} aria-hidden="true">
              ·
            </span>
          )}
          {part.node}
        </Fragment>
      ))}
    </p>
  );
}

// 머리말에 대상이 없으면 GitHub 실행의 이름에서 찾는다
function findTarget(header: LogHeader | null, run: WorkflowRun | undefined): LogRowTarget | null {
  const headerTarget = header === null ? null : parseTarget(header.target);
  if (headerTarget !== null) {
    return headerTarget;
  }
  return run === undefined ? null : parseRunTarget(run.display_title);
}

function TargetLink({ target }: { target: LogRowTarget }) {
  const href = getTargetHref(target);
  const label = getTargetLabel(target);
  return href.inApp ? <Link to={href.to}>{label}</Link> : <a href={href.to}>{label}</a>;
}

// 예: 「14:03 → 14:08 (5분 0초)」
function RunTime({ header }: { header: LogHeader }) {
  const { started, finished } = header;
  let finishedText = "";
  if (finished !== "") {
    finishedText = ` → ${getClockText(finished)} (${makeSpentTimeText(started, finished)})`;
  }
  return (
    <span className="data" title={getFullTimeText(started)}>
      {getClockText(started)}
      {finishedText}
    </span>
  );
}

function makeSpentTimeText(started: string, finished: string): string {
  const milliseconds = Date.parse(finished) - Date.parse(started);
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}
