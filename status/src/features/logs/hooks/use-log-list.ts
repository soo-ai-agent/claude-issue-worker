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
import { type LogTextRead, type RowSummaries, rowSummariesOf } from "@/features/logs/utils/row-summaries";
import { type CreatedPull, createdPullOf } from "@/features/logs/utils/base-issue";
import { targetKeyOf } from "@/features/logs/utils/log-target";
import { NO_DAY_LABEL, filterRowsByTarget, groupRowsByDay, isChangeableRun, isPeriodicRole, isUnreadRow, logRowsOf, mergeRowsByRun, rowsMaybeForTarget, rowsOfRunsWithoutLog } from "@/features/logs/utils/rows";
import { issueNumbersOf, summaryTargets } from "@/features/logs/utils/summary";
import { logPathOf, logTextOptions } from "@/lib/github/logs";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import { StatusTone } from "@/types/status-tone";
import { type RunStatus, statusOfRun } from "@/utils/run-status";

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
  readonly unknownCount: number;
  readonly isLoading: boolean;
  readonly logsError: Error | null;
  readonly runsError: Error | null;
  readonly isRefetchError: boolean;
  readonly changeRun: ChangeRun;
  readonly body: LogListBody;
  readonly readMore: () => void;
}

function cachedTextOf(queryClient: QueryClient, file: LogFile): string | undefined {
  return queryClient.getQueryData(logTextOptions(logPathOf(file, "log")).queryKey);
}

// 로그 글에는 다른 PR 이야기가 섞일 수 있어 머리말의 이슈와 번호가 같을 때만 믿는다
function createdPullsOf(queryClient: QueryClient, files: readonly LogFile[]): Map<number, number> {
  const issues: Map<number, number> = new Map();
  for (const file of files) {
    const text: string | undefined = file.role === RoleKey.WORK ? cachedTextOf(queryClient, file) : undefined;
    const created: CreatedPull | null = text === undefined ? null : createdPullOf(text);
    if (text !== undefined && created !== null && parseHeader(text)?.target === `issue#${created.issue}`) {
      issues.set(created.pull, created.issue);
    }
  }
  return issues;
}

export function useLogList(): LogListView {
  const filter: LogFilter = useLogFilter();
  const queryClient: QueryClient = useQueryClient();
  const issues: LogIssues = useLogIssues();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const changeRun: ChangeRun = useChangeRun();
  const [moreSummaries, setMoreSummaries] = useState<number>(0);

  const isAll: boolean = filter.role === ALL_ROLES;
  const allFiles: readonly LogFile[] = logsQuery.data?.files ?? [];
  const targetKey: string | null = filter.target === null ? null : targetKeyOf(filter.target);
  const createdPulls: Map<number, number> = createdPullsOf(queryClient, allFiles);

  function isShownRole(role: string): boolean {
    return isAll ? filter.showPeriodic || !isPeriodicRole(role) : role === filter.role;
  }

  function issueOfPull(pullNumber: number): number | null {
    return issues.issueOfPull(pullNumber) ?? createdPulls.get(pullNumber) ?? null;
  }

  function headerOf(file: LogFile): LogHeader | null {
    const text: string | undefined = cachedTextOf(queryClient, file);
    return text === undefined ? null : parseHeader(text);
  }

  function readMore(): void {
    setMoreSummaries((previous: number): number => previous + MORE_SUMMARY_ROWS);
  }

  const files: LogFile[] = allFiles.filter((file: LogFile): boolean => isShownRole(file.role));
  const logRows: LogRow[] = logRowsOf(files, runsQuery.data ?? new Map(), headerOf, isAll, issueOfPull);
  const runRows: LogRow[] = rowsOfRunsWithoutLog(runsQuery.data?.values() ?? [], allFiles, isAll, issueOfPull)
    .filter((row: LogRow): boolean => isShownRole(row.role));
  const allRows: LogRow[] = mergeRowsByRun(logRows, runRows);
  const candidates: LogRow[] = rowsMaybeForTarget(allRows, targetKey);
  const summaryFiles: LogFile[] = summaryTargets(
    candidates.flatMap((row: LogRow): readonly LogFile[] => row.files),
    SUMMARY_ROWS + moreSummaries,
    PERIODIC_SUMMARY_ROWS + moreSummaries,
  );
  const textQueries: UseQueryResult<string, Error>[] = useGetLogTexts(summaryFiles.map((file: LogFile): string => logPathOf(file, "log")));
  const summaries: RowSummaries = rowSummariesOf(summaryFiles.map((file: LogFile, index: number): LogTextRead =>
    ({ path: logPathOf(file, "log"), role: file.role, text: textQueries[index].data, isError: textQueries[index].isError })));

  function resultOf(file: LogFile): LogFileResult {
    const path: string = logPathOf(file, "log");
    return { file: file, isSummaryTarget: summaries.has(path), summary: summaries.get(path) };
  }

  function periodicIssuesOf(row: LogRow): number[] {
    return issueNumbersOf(row.files.flatMap((file: LogFile): string[] => {
      const text: string | undefined = cachedTextOf(queryClient, file);
      return text === undefined ? [] : parseLog(text).lines;
    }));
  }

  function filterSearchOf(row: LogRow): string | null {
    if (row.target === null) {
      return null;
    }
    const target: LogRowTarget = row.issue === null ? row.target : { kind: "issue", number: row.issue };
    return filter.searchWith("target", targetKeyOf(target));
  }

  function itemOf(row: LogRow): LogListItem {
    return {
      row: row,
      issueTitle: row.issue === null ? null : issues.titleOf(row.issue),
      filterSearch: filterSearchOf(row),
      periodicIssues: row.target === null && row.isPeriodic ? periodicIssuesOf(row) : [],
      results: row.files.map(resultOf),
      canChangeRun: row.run !== null && row.isLatestAttempt && isChangeableRun(row.run),
    };
  }

  function dayOf(day: LogDay): LogListDay {
    const unreadRows: LogRow[] = day.label === NO_DAY_LABEL ? day.rows.filter(isUnreadRow) : [];
    return {
      label: day.label,
      items: day.rows.filter((row: LogRow): boolean => !unreadRows.includes(row)).map(itemOf),
      unreadRowCount: unreadRows.length,
      unreadFiles: unreadRows.flatMap((row: LogRow): readonly LogFile[] => row.files),
    };
  }

  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;
  const rows: LogRow[] = filterRowsByTarget(allRows, targetKey);
  const unknownCount: number = targetKey === null || isPending
    ? 0
    : candidates.filter((row: LogRow): boolean =>
      row.target === null && row.files.some((file: LogFile): boolean => summaries.get(logPathOf(file, "log")) === undefined)).length;
  const statuses: RunStatus[] = rows.flatMap((row: LogRow): RunStatus[] => row.state === null ? [] : [statusOfRun(row.state)]);

  return {
    role: filter.role,
    hasTarget: filter.target !== null,
    unknownCount: unknownCount,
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
        isTruncated: logsQuery.data.truncated,
        rowCount: rows.length,
        runningCount: statuses.filter((status: RunStatus): boolean => !status.isFinished).length,
        failedCount: statuses.filter((status: RunStatus): boolean => status.tone === StatusTone.FAILED).length,
        days: groupRowsByDay(rows).map(dayOf),
        unreadCount: rows.flatMap((row: LogRow): readonly LogFile[] => row.files)
          .filter((file: LogFile): boolean => !summaries.has(logPathOf(file, "log"))).length,
      },
    readMore: readMore,
  };
}
