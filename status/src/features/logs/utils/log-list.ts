import type { LogDay } from "@/features/logs/types/log-day";
import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogListResult } from "@/features/logs/types/log-list-body";
import type { LogListDay } from "@/features/logs/types/log-list-day";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { getTargetKey } from "@/features/logs/utils/log-target";
import { parseLog } from "@/features/logs/utils/logs";
import { type RowSummaries, countUnreadFiles, getSummaryState } from "@/features/logs/utils/row-summaries";
import { NO_DAY_LABEL, groupRowsByDay, isChangeableRun, isUnreadRow } from "@/features/logs/utils/rows";
import { readIssueNumbers } from "@/features/logs/utils/summary";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import { StatusTone } from "@/types/status-tone";
import { type RunStatus, getRunStatus } from "@/utils/run-status";

export interface LogListSource {
  readonly summaries: RowSummaries;
  readonly getText: (file: LogFile) => string;
  readonly findIssueTitle: (issueNumber: number) => string | null;
  readonly makeSearch: (key: string, value: string | null) => string;
}

function makeFilterSearch(row: LogRow, source: LogListSource): string | null {
  if (row.target === null) {
    return null;
  }
  const target: LogRowTarget = row.issue === null ? row.target : { kind: "issue", number: row.issue };
  return source.makeSearch("target", getTargetKey(target));
}

function readPeriodicIssues(row: LogRow, source: LogListSource): number[] {
  if (row.target !== null || !row.isPeriodic) {
    return [];
  }
  return readIssueNumbers(row.files.flatMap((file: LogFile): string[] => parseLog(source.getText(file)).lines));
}

function makeListItem(row: LogRow, source: LogListSource): LogListItem {
  return {
    row: row,
    issueTitle: row.issue === null ? null : source.findIssueTitle(row.issue),
    filterSearch: makeFilterSearch(row, source),
    periodicIssues: readPeriodicIssues(row, source),
    results: row.files.map((file: LogFile): LogFileResult => ({ file: file, summaryState: getSummaryState(source.summaries, file) })),
    canChangeRun: row.run !== null && row.isLatestAttempt && isChangeableRun(row.run),
  };
}

function makeListDay(day: LogDay, source: LogListSource): LogListDay {
  const unreadRows: LogRow[] = day.label === NO_DAY_LABEL ? day.rows.filter(isUnreadRow) : [];
  const shownRows: LogRow[] = day.rows.filter((row: LogRow): boolean => !unreadRows.includes(row));
  return {
    label: day.label,
    items: shownRows.map((row: LogRow): LogListItem => makeListItem(row, source)),
    unreadRowCount: unreadRows.length,
    unreadFiles: unreadRows.flatMap((row: LogRow): readonly LogFile[] => row.files),
  };
}

export function makeLogListResult(logs: LogList, allRows: readonly LogRow[], shownRows: readonly LogRow[], source: LogListSource): LogListResult {
  const statuses: RunStatus[] = shownRows.flatMap((row: LogRow): RunStatus | [] => row.state === null ? [] : getRunStatus(row.state));
  return {
    status: "success",
    hasNoLogs: logs.files.length === 0,
    isNoLogsCompact: allRows.length > 0,
    hasTable: allRows.length > 0 || logs.files.length > 0,
    isTruncated: logs.isCut,
    rowCount: shownRows.length,
    runningCount: statuses.filter((status: RunStatus): boolean => !status.isFinished).length,
    failedCount: statuses.filter((status: RunStatus): boolean => status.tone === StatusTone.FAILED).length,
    days: groupRowsByDay(shownRows).map((day: LogDay): LogListDay => makeListDay(day, source)),
    unreadCount: countUnreadFiles(shownRows, source.summaries),
  };
}
