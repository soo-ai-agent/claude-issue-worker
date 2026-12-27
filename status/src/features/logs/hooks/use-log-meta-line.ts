import { makeRunMap } from "@/features/logs/utils/rows";
import { useQuery } from "@tanstack/react-query";
import { useLogIssues } from "@/features/logs/hooks/use-log-issues";
import { parseHeader, parseTarget } from "@/features/logs/utils/logs";
import { findBaseIssue } from "@/features/logs/utils/base-issue";
import { parseRunTarget } from "@/features/logs/utils/log-target";
import { getLogFilePath, logRunsOptions, logTextOptions } from "@/lib/github/logs";
import { type RunStatus, getRunStatus } from "@/utils/run-status";
import type { LogRowTarget } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

export interface LogMetaLineView {
  issue: number | null;
  issueTitle: string | null;
  target: LogRowTarget | null;
  status: RunStatus | null;
  started: string;
  finished: string;
}

export function useLogMetaLine(file: LogFile): LogMetaLineView {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "log")));
  const runsQuery = useQuery({ ...logRunsOptions(), select: makeRunMap });
  const issues = useLogIssues();

  const header = textQuery.data === undefined ? null : parseHeader(textQuery.data);
  const run = runsQuery.data?.get(file.runId) ?? null;
  const target =
    parseTarget(header?.target ?? null) ??
    (run === null ? null : parseRunTarget(run.display_title));
  const issue = findBaseIssue(header, target, issues.findIssueOfPull);
  return {
    issue,
    issueTitle: issue === null ? null : issues.findIssueTitle(issue),
    target: target === null || (target.kind === "issue" && issue !== null) ? null : target,
    status:
      header === null || header.status === ""
        ? null
        : getRunStatus({ status: "completed", conclusion: header.status }),
    started: header?.started ?? "",
    finished: header?.finished ?? "",
  };
}
