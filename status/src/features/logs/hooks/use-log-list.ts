import { type QueryClient, type UseQueryResult, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { RoleKey } from "@/config/engine";
import { type ChangeRun, useChangeRun } from "@/features/logs/hooks/use-change-run";
import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogTexts } from "@/features/logs/hooks/use-get-log-texts";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import { ALL_ROLES, type LogFilter, useLogFilter } from "@/features/logs/hooks/use-log-filter";
import { type LogIssues, useLogIssues } from "@/features/logs/hooks/use-log-issues";
import type { LogDay } from "@/features/logs/types/log-day";
import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogListDay } from "@/features/logs/types/log-list-day";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseHeader, parseLog } from "@/features/logs/utils/logs";
import { type LogTextRead, type RowSummaries, makeRowSummaries } from "@/features/logs/utils/row-summaries";
import { type CreatedPull, findCreatedPull } from "@/features/logs/utils/base-issue";
import { getTargetKey } from "@/features/logs/utils/log-target";
import { NO_DAY_LABEL, filterRowsByTarget, groupRowsByDay, isChangeableRun, isPeriodicRole, isUnreadRow, makeLogRows, mergeRowsByRun, pickRowsToRead, makeRowsWithoutLog } from "@/features/logs/utils/rows";
import { readIssueNumbers, pickSummaryFiles } from "@/features/logs/utils/summary";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import { StatusTone } from "@/types/status-tone";
import { type RunStatus, getRunStatus } from "@/utils/run-status";

const SUMMARY_ROWS: number = 30;
const PERIODIC_SUMMARY_ROWS: number = 40;
const MORE_SUMMARY_ROWS: number = 30;

export type LogListBody =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly hasNoLogs: boolean;
    readonly isNoLogsCompact: boolean;
    readonly hasTable: boolean;
    readonly isTruncated: boolean;
    readonly rowCount: number;
    readonly runningCount: number;
    readonly failedCount: number;
    readonly days: readonly LogListDay[];
    readonly unreadCount: number;
  };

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

function findCachedText(queryClient: QueryClient, file: LogFile): string | undefined {
  return queryClient.getQueryData(logTextOptions(getLogFilePath(file, "log")).queryKey);
}

// 로그 글에는 다른 PR 이야기가 섞일 수 있어 머리말의 이슈와 번호가 같을 때만 믿는다
function makePullIssueMap(queryClient: QueryClient, files: readonly LogFile[]): Map<number, number> {
  const issueByPull: Map<number, number> = new Map();
  for (const file of files) {
    const text: string | undefined = file.role === RoleKey.WORK ? findCachedText(queryClient, file) : undefined;
    const created: CreatedPull | null = text === undefined ? null : findCreatedPull(text);
    if (text !== undefined && created !== null && parseHeader(text)?.target === `issue#${created.issue}`) {
      issueByPull.set(created.pull, created.issue);
    }
  }
  return issueByPull;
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
  const allFiles: readonly LogFile[] = logsQuery.data?.files ?? [];
  const targetKey: string | null = filter.target === null ? null : getTargetKey(filter.target);
  const issueByPull: Map<number, number> = makePullIssueMap(queryClient, allFiles);

  function isShownRole(role: string): boolean {
    return isAll ? filter.showPeriodic || !isPeriodicRole(role) : role === filter.role;
  }

  function findIssueOfPull(pullNumber: number): number | null {
    return issues.findIssueOfPull(pullNumber) ?? issueByPull.get(pullNumber) ?? null;
  }

  function findHeader(file: LogFile): LogHeader | null {
    const text: string | undefined = findCachedText(queryClient, file);
    return text === undefined ? null : parseHeader(text);
  }

  function readMore(): void {
    setExtraSummaryCount((previous: number): number => previous + MORE_SUMMARY_ROWS);
  }

  const files: LogFile[] = allFiles.filter((file: LogFile): boolean => isShownRole(file.role));
  const logRows: LogRow[] = makeLogRows(files, runsQuery.data ?? new Map(), findHeader, isAll, findIssueOfPull);
  const runRows: LogRow[] = makeRowsWithoutLog(runsQuery.data?.values() ?? [], allFiles, isAll, findIssueOfPull)
    .filter((row: LogRow): boolean => isShownRole(row.role));
  const allRows: LogRow[] = mergeRowsByRun(logRows, runRows);
  const rowsToRead: LogRow[] = pickRowsToRead(allRows, targetKey);
  const summaryFiles: LogFile[] = pickSummaryFiles(
    rowsToRead.flatMap((row: LogRow): readonly LogFile[] => row.files),
    SUMMARY_ROWS + extraSummaryCount,
    PERIODIC_SUMMARY_ROWS + extraSummaryCount,
  );
  const textQueries: UseQueryResult<string, Error>[] = useGetLogTexts(summaryFiles.map((file: LogFile): string => getLogFilePath(file, "log")));
  const summaries: RowSummaries = makeRowSummaries(summaryFiles.map((file: LogFile, index: number): LogTextRead =>
    ({ path: getLogFilePath(file, "log"), role: file.role, text: textQueries[index].data, isError: textQueries[index].isError })));

  function makeFileResult(file: LogFile): LogFileResult {
    const path: string = getLogFilePath(file, "log");
    return { file: file, isSummaryTarget: summaries.has(path), summary: summaries.get(path) };
  }

  function readPeriodicIssues(row: LogRow): number[] {
    return readIssueNumbers(row.files.flatMap((file: LogFile): string[] => {
      const text: string | undefined = findCachedText(queryClient, file);
      return text === undefined ? [] : parseLog(text).lines;
    }));
  }

  function makeFilterSearch(row: LogRow): string | null {
    if (row.target === null) {
      return null;
    }
    const target: LogRowTarget = row.issue === null ? row.target : { kind: "issue", number: row.issue };
    return filter.makeSearch("target", getTargetKey(target));
  }

  function makeListItem(row: LogRow): LogListItem {
    return {
      row: row,
      issueTitle: row.issue === null ? null : issues.findIssueTitle(row.issue),
      filterSearch: makeFilterSearch(row),
      periodicIssues: row.target === null && row.isPeriodic ? readPeriodicIssues(row) : [],
      results: row.files.map(makeFileResult),
      canChangeRun: row.run !== null && row.isLatestAttempt && isChangeableRun(row.run),
    };
  }

  function makeListDay(day: LogDay): LogListDay {
    const unreadRows: LogRow[] = day.label === NO_DAY_LABEL ? day.rows.filter(isUnreadRow) : [];
    return {
      label: day.label,
      items: day.rows.filter((row: LogRow): boolean => !unreadRows.includes(row)).map(makeListItem),
      unreadRowCount: unreadRows.length,
      unreadFiles: unreadRows.flatMap((row: LogRow): readonly LogFile[] => row.files),
    };
  }

  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;
  const rows: LogRow[] = filterRowsByTarget(allRows, targetKey);
  const checkingCount: number = targetKey === null || isPending
    ? 0
    : rowsToRead.filter((row: LogRow): boolean =>
      row.target === null && row.files.some((file: LogFile): boolean => summaries.get(getLogFilePath(file, "log")) === undefined)).length;
  const statuses: RunStatus[] = rows.flatMap((row: LogRow): RunStatus[] => row.state === null ? [] : [getRunStatus(row.state)]);

  return {
    role: filter.role,
    hasTarget: filter.target !== null,
    checkingCount: checkingCount,
    isLoading: isPending && !logsQuery.isLoadingError,
    logsError: logsQuery.isLoadingError ? logsQuery.error : null,
    runsError: runsQuery.isLoadingError ? runsQuery.error : null,
    isRefetchError: logsQuery.isRefetchError || runsQuery.isRefetchError,
    changeRun: changeRun,
    body: logsQuery.data === undefined || runsQuery.isPending
      ? { status: "pending" }
      : {
        status: "success",
        hasNoLogs: logsQuery.data.files.length === 0,
        isNoLogsCompact: allRows.length > 0,
        hasTable: allRows.length > 0 || logsQuery.data.files.length > 0,
        isTruncated: logsQuery.data.isCut,
        rowCount: rows.length,
        runningCount: statuses.filter((status: RunStatus): boolean => !status.isFinished).length,
        failedCount: statuses.filter((status: RunStatus): boolean => status.tone === StatusTone.FAILED).length,
        days: groupRowsByDay(rows).map(makeListDay),
        unreadCount: rows.flatMap((row: LogRow): readonly LogFile[] => row.files)
          .filter((file: LogFile): boolean => !summaries.has(getLogFilePath(file, "log"))).length,
      },
    readMore: readMore,
  };
}
