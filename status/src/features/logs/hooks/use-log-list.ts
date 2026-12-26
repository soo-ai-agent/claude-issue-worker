import { type QueryClient, type UseQueryResult, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { type ChangeRun, useChangeRun } from "@/features/logs/hooks/use-change-run";
import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogTexts } from "@/features/logs/hooks/use-get-log-texts";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import { ALL_ROLES, type LogFilter, useLogFilter } from "@/features/logs/hooks/use-log-filter";
import { type LogIssues, useLogIssues } from "@/features/logs/hooks/use-log-issues";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogListBody } from "@/features/logs/types/log-list-body";
import type { LogRow } from "@/features/logs/types/log-row";
import { makePullIssueMap } from "@/features/logs/utils/base-issue";
import { type LogListSource, makeLogListResult } from "@/features/logs/utils/log-list";
import { getTargetKey } from "@/features/logs/utils/log-target";
import { parseHeader } from "@/features/logs/utils/logs";
import { countCheckingRows, makeRowSummaries } from "@/features/logs/utils/row-summaries";
import { filterRowsByTarget, isPeriodicRole, makeLogRows, makeRowsWithoutLog, mergeRowsByRun, pickRowsToRead } from "@/features/logs/utils/rows";
import { pickSummaryFiles } from "@/features/logs/utils/summary";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";

const SUMMARY_ROWS: number = 30;
const PERIODIC_SUMMARY_ROWS: number = 40;
const MORE_SUMMARY_ROWS: number = 30;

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
  const filter: LogFilter = useLogFilter();
  const queryClient: QueryClient = useQueryClient();
  const issues: LogIssues = useLogIssues();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const changeRun: ChangeRun = useChangeRun();
  const [extraSummaryCount, setExtraSummaryCount] = useState<number>(0);

  const isAll: boolean = filter.role === ALL_ROLES;
  const targetKey: string | null = filter.target === null ? null : getTargetKey(filter.target);
  const files: readonly LogFile[] = logsQuery.data?.files ?? [];
  const runs: Map<number, WorkflowRun> = runsQuery.data ?? new Map();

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

  function readMore(): void {
    setExtraSummaryCount((previous: number): number => previous + MORE_SUMMARY_ROWS);
  }

  const issueByPull: Map<number, number> = makePullIssueMap(files, getCachedText);
  const shownFiles: LogFile[] = files.filter((file: LogFile): boolean => isShownRole(file.role));
  const logRows: LogRow[] = makeLogRows(shownFiles, runs, findHeader, isAll, findIssueOfPull);
  const runRows: LogRow[] = makeRowsWithoutLog(runs.values(), files, isAll, findIssueOfPull).filter((row: LogRow): boolean => isShownRole(row.role));
  const allRows: LogRow[] = mergeRowsByRun(logRows, runRows);
  const rowsToRead: LogRow[] = pickRowsToRead(allRows, targetKey);
  const summaryFiles: LogFile[] = pickSummaryFiles(
    rowsToRead.flatMap((row: LogRow): readonly LogFile[] => row.files),
    SUMMARY_ROWS + extraSummaryCount,
    PERIODIC_SUMMARY_ROWS + extraSummaryCount,
  );
  const textQueries: UseQueryResult<string, Error>[] = useGetLogTexts(summaryFiles.map((file: LogFile): string => getLogFilePath(file, "log")));
  const source: LogListSource = {
    summaries: makeRowSummaries(summaryFiles, textQueries),
    getText: getCachedText,
    findIssueTitle: issues.findIssueTitle,
    makeSearch: filter.makeSearch,
  };
  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;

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
