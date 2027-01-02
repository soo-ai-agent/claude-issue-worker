import { useQueries, useQuery, useQueryClient, type QueryClient, type UseQueryResult } from "@tanstack/react-query";

import type { RoleKey } from "@/config/engine";
import { makeIssueFinder, makePullIssueMap } from "@/features/logs/utils/base-issue";
import { parseHeader, readLogLines } from "@/features/logs/utils/logs";
import { filterRowsByTarget, groupRowsByDay, isPeriodicRole, makeLogRows, makeRowsWithoutLog, mergeRowsByTime, pickRowsToRead, type LogDay } from "@/features/logs/utils/rows";
import { pickSummaryFiles, readIssueNumbers, readLogSummary } from "@/features/logs/utils/summary";
import { boardOptions } from "@/lib/github/board";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { IssueOfPull, LogFileResult, LogListDay, LogListItem, LogRow, SummaryState, LogHeader } from "@/features/logs/types";
import type { WorkflowRun, Issue } from "@/types/github";
import type { LogFile, Board } from "@/types/shared";

const READ_COUNT: number = 30;
const PERIODIC_READ_COUNT: number = 40;

interface LogRowsInput {
  files: LogFile[];
  runs: Map<number, WorkflowRun>;
  shownRole: RoleKey | "all";
  isPeriodicShown: boolean;
  targetKey: string;
  extraReadCount: number;
}

export interface LogRowsView {
  hasAnyRow: boolean;
  rows: LogRow[];
  days: LogListDay[];
  checkingCount: number;
  unreadCount: number;
}

export function useLogRows(input: LogRowsInput): LogRowsView {
  const { files, targetKey, extraReadCount }: LogRowsInput = input;
  const queryClient: QueryClient = useQueryClient();
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());

  const textByFile: Map<LogFile, string> = getLoadedTexts(queryClient, files);
  const issues: Issue[] = boardQuery.data?.issues ?? [];
  const findIssueOnBoard: IssueOfPull = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issueByPull: Map<number, number> = makePullIssueMap(textByFile);

  function findIssueOfPull(pullNumber: number): number | null {
    return findIssueOnBoard(pullNumber) ?? issueByPull.get(pullNumber) ?? null;
  }

  const allRows: LogRow[] = makeRowsOfShownRoles(input, textByFile, findIssueOfPull);
  const rows: LogRow[] = filterRowsByTarget(allRows, targetKey);

  const rowsToRead: LogRow[] = pickRowsToRead(allRows, targetKey);
  const candidateFiles: LogFile[] = rowsToRead.flatMap((row: LogRow): LogFile[] => row.files);
  const filesToRead: LogFile[] = pickSummaryFiles(candidateFiles, READ_COUNT + extraReadCount, PERIODIC_READ_COUNT + extraReadCount);
  const textQueries: UseQueryResult<string, Error>[] = useQueries({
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
    return {
      row,
      issueTitle: issues.find((issue: Issue): boolean => issue.number === row.issue)?.title ?? "",
      periodicIssues: readPeriodicIssues(row, textByFile),
      results: row.files.map((file: LogFile): LogFileResult => ({ file, summaryState: getSummaryState(file) })),
    };
  }

  function isChecking(row: LogRow): boolean {
    const hasPending: boolean = row.files.some((file: LogFile): boolean => getSummaryState(file).status === "pending");
    return row.target === null && hasPending;
  }

  return {
    hasAnyRow: allRows.length > 0,
    rows,
    days: groupRowsByDay(rows).map(
      (day: LogDay): LogListDay => ({
        label: day.label,
        items: day.rows.map(makeItem),
      }),
    ),
    checkingCount: targetKey === "" ? 0 : rowsToRead.filter(isChecking).length,
    unreadCount: candidateFiles.length - filesToRead.length,
  };
}

function getLoadedTexts(queryClient: QueryClient, files: readonly LogFile[]): Map<LogFile, string> {
  const textByFile: Map<LogFile, string> = new Map<LogFile, string>();
  for (const file of files) {
    const text: string | undefined = queryClient.getQueryData(logTextOptions(getLogFilePath(file, "log")).queryKey);
    if (text !== undefined) {
      textByFile.set(file, text);
    }
  }
  return textByFile;
}

function makeRowsOfShownRoles({ files, runs, shownRole, isPeriodicShown }: LogRowsInput, textByFile: Map<LogFile, string>, findIssueOfPull: IssueOfPull): LogRow[] {
  const isAllRoles: boolean = shownRole === "all";

  function isShownRole(role: RoleKey): boolean {
    return isAllRoles ? isPeriodicShown || !isPeriodicRole(role) : role === shownRole;
  }

  const shownFiles: LogFile[] = files.filter((file: LogFile): boolean => isShownRole(file.role));
  const headerByFile: Map<LogFile, LogHeader> = new Map([...textByFile].map(([file, text]: [LogFile, string]): [LogFile, LogHeader] => [file, parseHeader(text)]));
  const logRows: LogRow[] = makeLogRows(shownFiles, runs, headerByFile, isAllRoles, findIssueOfPull);
  const runRows: LogRow[] = makeRowsWithoutLog(runs.values(), files, isAllRoles, findIssueOfPull);
  const shownRunRows: LogRow[] = runRows.filter((row: LogRow): boolean => isShownRole(row.role));
  return mergeRowsByTime(logRows, shownRunRows);
}

function readPeriodicIssues(row: LogRow, textByFile: Map<LogFile, string>): number[] {
  if (!row.isPeriodic || row.target !== null) {
    return [];
  }
  return readIssueNumbers(row.files.flatMap((file: LogFile): string[] => readLogLines(textByFile.get(file) ?? "")));
}

function makeSummaryState(file: LogFile, textQuery: UseQueryResult<string, Error>): SummaryState {
  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isLoadingError) {
    return { status: "error" };
  }
  return { status: "success", summary: readLogSummary(textQuery.data, file.role) };
}
