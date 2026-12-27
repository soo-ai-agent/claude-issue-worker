import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { type ChangeRun, useChangeRun } from "@/features/logs/hooks/use-change-run";
import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogTexts } from "@/features/logs/hooks/use-get-log-texts";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import { ALL_ROLES, useLogFilter } from "@/features/logs/hooks/use-log-filter";
import { useLogIssues } from "@/features/logs/hooks/use-log-issues";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogListBody } from "@/features/logs/types/log-list-body";
import { makePullIssueMap } from "@/features/logs/utils/base-issue";
import { type LogListSource, makeLogListResult } from "@/features/logs/utils/log-list";
import { getTargetKey } from "@/features/logs/utils/log-target";
import { parseHeader } from "@/features/logs/utils/logs";
import { countCheckingRows, makeRowSummaries } from "@/features/logs/utils/row-summaries";
import { filterRowsByTarget, isPeriodicRole, makeLogRows, makeRowsWithoutLog, mergeRowsByRun, pickRowsToRead } from "@/features/logs/utils/rows";
import { pickSummaryFiles } from "@/features/logs/utils/summary";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";
const SUMMARY_ROWS = 30;
const PERIODIC_SUMMARY_ROWS = 40;
const MORE_SUMMARY_ROWS = 30;

export interface LogListView {
  readonly role: string;
  readonly hasTarget: boolean;
  readonly checkingCount: number;
  readonly isLoading: boolean;
  readonly logsError: Error | null;
  readonly runsError: Error | null;
  readonly isRefetchError: boolean;
  readonly changeRun: ChangeRun;
  readonly body: LogListBody;
  readonly readMore: () => void;
}

export function useLogList(): LogListView {
  const filter = useLogFilter();
  const queryClient = useQueryClient();
  const issues = useLogIssues();
  const logsQuery = useGetLogs();
  const runsQuery = useGetLogRuns();
  const changeRun = useChangeRun();
  const [extraSummaryCount, setExtraSummaryCount] = useState(0);

  const isAll = filter.role === ALL_ROLES;
  const targetKey = filter.target === null ? null : getTargetKey(filter.target);
  const files: readonly LogFile[] = logsQuery.data?.files ?? [];
  const runs = runsQuery.data ?? new Map();

  function getCachedText(file: LogFile): string {
    return queryClient.getQueryData(logTextOptions(getLogFilePath(file, "log")).queryKey) ?? "";
  }

  function findHeader(file: LogFile): LogHeader | null {
    return parseHeader(getCachedText(file));
  }

  function findIssueOfPull(pullNumber: number): number | null {
    return issues.findIssueOfPull(pullNumber) ?? issueByPull.get(pullNumber) ?? null;
  }

  function isShownRole(role: string): boolean {
    if (!isAll) {
      return role === filter.role;
    }
    return filter.showPeriodic || !isPeriodicRole(role);
  }

  function readMore() {
    setExtraSummaryCount((previous) => previous + MORE_SUMMARY_ROWS);
  }

  const issueByPull = makePullIssueMap(files, getCachedText);
  const shownFiles = files.filter((file) => isShownRole(file.role));
  const logRows = makeLogRows(shownFiles, runs, findHeader, isAll, findIssueOfPull);
  const runRows = makeRowsWithoutLog(runs.values(), files, isAll, findIssueOfPull).filter((row) => isShownRole(row.role));
  const allRows = mergeRowsByRun(logRows, runRows);
  const rowsToRead = pickRowsToRead(allRows, targetKey);
  const summaryFiles = pickSummaryFiles(
    rowsToRead.flatMap((row) => row.files),
    SUMMARY_ROWS + extraSummaryCount,
    PERIODIC_SUMMARY_ROWS + extraSummaryCount,
  );
  const textQueries = useGetLogTexts(summaryFiles.map((file) => getLogFilePath(file, "log")));
  const source: LogListSource = {
    summaries: makeRowSummaries(summaryFiles, textQueries),
    getText: getCachedText,
    findIssueTitle: issues.findIssueTitle,
    makeSearch: filter.makeSearch,
  };
  const isPending = logsQuery.isPending || runsQuery.isPending;

  return {
    role: filter.role,
    hasTarget: filter.target !== null,
    checkingCount: targetKey === null || isPending ? 0 : countCheckingRows(rowsToRead, source.summaries),
    isLoading: isPending && !logsQuery.isLoadingError,
    logsError: logsQuery.isLoadingError ? logsQuery.error : null,
    runsError: runsQuery.isLoadingError ? runsQuery.error : null,
    isRefetchError: logsQuery.isRefetchError || runsQuery.isRefetchError,
    changeRun: changeRun,
    body: logsQuery.data === undefined || runsQuery.isPending
      ? { status: "pending" }
      : makeLogListResult(logsQuery.data, allRows, filterRowsByTarget(allRows, targetKey), source),
    readMore: readMore,
  };
}
