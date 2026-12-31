import { useQueries, useQuery, useQueryClient, type QueryClient, type UseQueryResult } from "@tanstack/react-query";

import type { Role } from "@/config/engine";
import { makeIssueFinder, makePullIssueMap } from "@/features/logs/utils/base-issue";
import { parseHeader, parseLog } from "@/features/logs/utils/logs";
import { filterRowsByTarget, groupRowsByDay, isPeriodicRole, makeLogRows, makeRowsWithoutLog, mergeRowsByTime, pickRowsToRead, type LogDay } from "@/features/logs/utils/rows";
import { pickSummaryFiles, readIssueNumbers, readLogSummary } from "@/features/logs/utils/summary";
import { boardOptions } from "@/lib/github/board";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogRow } from "@/features/logs/types/log-row";
import type { SummaryState } from "@/features/logs/types/summary-state";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Board } from "@/types/board";
import type { LogFile } from "@/types/log-file";

const READ_COUNT: number = 30;
const PERIODIC_READ_COUNT: number = 40;

interface LogRowsInput {
  files: LogFile[];
  runs: Map<number, WorkflowRun>;
  role: Role | undefined;
  isPeriodicShown: boolean;
  targetKey: string | null;
  extraReadCount: number;
}

export function useLogRows(input: LogRowsInput) {
  const { files, targetKey, extraReadCount }: LogRowsInput = input;
  const queryClient: QueryClient = useQueryClient();
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());

  function getLoadedText(file: LogFile): string {
    const options = logTextOptions(getLogFilePath(file, "log"));
    return queryClient.getQueryData(options.queryKey) ?? "";
  }

  const findIssueOnBoard: IssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issueByPull: Map<number, number> = makePullIssueMap(files, getLoadedText);

  function findIssueOfPull(pullNumber: number): number | null {
    return findIssueOnBoard(pullNumber) ?? issueByPull.get(pullNumber) ?? null;
  }

  const allRows: LogRow[] = makeRowsOfShownRoles(input, getLoadedText, findIssueOfPull);
  const rows: LogRow[] = filterRowsByTarget(allRows, targetKey);

  const rowsToRead: LogRow[] = pickRowsToRead(allRows, targetKey);
  const candidateFiles: LogFile[] = rowsToRead.flatMap((row: LogRow): LogFile[] => row.files);
  const filesToRead: LogFile[] = pickSummaryFiles(candidateFiles, READ_COUNT + extraReadCount, PERIODIC_READ_COUNT + extraReadCount);
  const textQueries = useQueries({
    queries: filesToRead.map((file: LogFile) => logTextOptions(getLogFilePath(file, "log"))),
  });
  const stateByFile: Map<LogFile, SummaryState> = new Map<LogFile, SummaryState>();
  filesToRead.forEach((file: LogFile, index: number): void => {
    stateByFile.set(file, makeSummaryState(file, textQueries[index]));
  });

  function getSummaryState(file: LogFile): SummaryState {
    return stateByFile.get(file) ?? { status: "unread" };
  }

  function makeItem(row: LogRow): LogListItem {
    const issue: Issue | undefined = boardQuery.data?.issues.find((found: Issue): boolean => found.number === row.issue);
    return {
      row,
      issueTitle: issue?.title,
      periodicIssues: readPeriodicIssues(row, getLoadedText),
      results: row.files.map((file: LogFile) => ({ file, summaryState: getSummaryState(file) })),
    };
  }

  function isChecking(row: LogRow): boolean {
    const hasPending: boolean = row.files.some((file: LogFile): boolean => getSummaryState(file).status === "pending");
    return row.target === null && hasPending;
  }

  return {
    hasAnyRow: allRows.length > 0,
    rows,
    days: groupRowsByDay(rows).map((day: LogDay) => ({
      label: day.label,
      items: day.rows.map(makeItem),
    })),
    checkingCount: targetKey === null ? 0 : rowsToRead.filter(isChecking).length,
    unreadCount: candidateFiles.length - filesToRead.length,
  };
}

function makeRowsOfShownRoles({ files, runs, role, isPeriodicShown }: LogRowsInput, getText: (file: LogFile) => string, findIssueOfPull: IssueOfPull): LogRow[] {
  function isShownRole(roleKey: string): boolean {
    if (role !== undefined) {
      return roleKey === role.key;
    }
    return isPeriodicShown || !isPeriodicRole(roleKey);
  }

  const isAllRoles: boolean = role === undefined;
  const logRows: LogRow[] = makeLogRows(
    files.filter((file: LogFile): boolean => isShownRole(file.role)),
    runs,
    (file: LogFile): LogHeader | null => parseHeader(getText(file)),
    isAllRoles,
    findIssueOfPull,
  );
  const runRows: LogRow[] = makeRowsWithoutLog(runs.values(), files, isAllRoles, findIssueOfPull);
  return mergeRowsByTime(
    logRows,
    runRows.filter((row: LogRow): boolean => isShownRole(row.role)),
  );
}

function readPeriodicIssues(row: LogRow, getText: (file: LogFile) => string): number[] {
  if (!row.isPeriodic || row.target !== null) {
    return [];
  }
  return readIssueNumbers(row.files.flatMap((file: LogFile): string[] => parseLog(getText(file)).lines));
}

function makeSummaryState(file: LogFile, textQuery: { data: string | undefined; isError: boolean }): SummaryState {
  if (textQuery.data !== undefined) {
    return { status: "success", summary: readLogSummary(textQuery.data, file.role) };
  }
  return { status: textQuery.isError ? "error" : "pending" };
}
