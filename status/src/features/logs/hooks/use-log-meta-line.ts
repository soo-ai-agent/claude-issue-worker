import type { UseQueryResult } from "@tanstack/react-query";

import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { type LogIssues, useLogIssues } from "@/features/logs/hooks/use-log-issues";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseHeader, parseTarget } from "@/features/logs/utils/logs";
import { findBaseIssue } from "@/features/logs/utils/base-issue";
import { parseRunTarget } from "@/features/logs/utils/log-target";
import { getLogFilePath } from "@/lib/github/logs";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";
import { type RunStatus, getRunStatus } from "@/utils/run-status";

export interface LogMetaLineView {
  readonly issue: number | null;
  readonly issueTitle: string | null;
  readonly target: LogRowTarget | null;
  readonly status: RunStatus | null;
  readonly started: string;
  readonly finished: string;
}

export function useLogMetaLine(file: LogFile): LogMetaLineView {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(getLogFilePath(file, "log"));
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const issues: LogIssues = useLogIssues();

  const header: LogHeader | null = textQuery.data === undefined ? null : parseHeader(textQuery.data);
  const run: WorkflowRun | null = runsQuery.data?.get(file.runId) ?? null;
  const target: LogRowTarget | null = parseTarget(header?.target ?? null) ?? (run === null ? null : parseRunTarget(run.display_title));
  const issue: number | null = findBaseIssue(header, target, issues.findIssueOfPull);
  return {
    issue: issue,
    issueTitle: issue === null ? null : issues.findIssueTitle(issue),
    target: target === null || (target.kind === "issue" && issue !== null) ? null : target,
    status: header === null || header.status === "" ? null : getRunStatus({ status: "completed", conclusion: header.status }),
    started: header?.started ?? "",
    finished: header?.finished ?? "",
  };
}
