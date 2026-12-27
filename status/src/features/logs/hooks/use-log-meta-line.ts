import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { useLogIssues } from "@/features/logs/hooks/use-log-issues";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseHeader, parseTarget } from "@/features/logs/utils/logs";
import { findBaseIssue } from "@/features/logs/utils/base-issue";
import { parseRunTarget } from "@/features/logs/utils/log-target";
import { getLogFilePath } from "@/lib/github/logs";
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
  const textQuery = useGetLogText(getLogFilePath(file, "log"));
  const runsQuery = useGetLogRuns();
  const issues = useLogIssues();

  const header = textQuery.data === undefined ? null : parseHeader(textQuery.data);
  const run = runsQuery.data?.get(file.runId) ?? null;
  const target = parseTarget(header?.target ?? null) ?? (run === null ? null : parseRunTarget(run.display_title));
  const issue = findBaseIssue(header, target, issues.findIssueOfPull);
  return {
    issue: issue,
    issueTitle: issue === null ? null : issues.findIssueTitle(issue),
    target: target === null || (target.kind === "issue" && issue !== null) ? null : target,
    status: header === null || header.status === "" ? null : getRunStatus({ status: "completed", conclusion: header.status }),
    started: header?.started ?? "",
    finished: header?.finished ?? "",
  };
}
